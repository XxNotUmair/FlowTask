package com.example.data

import android.content.Context
import android.util.Log
import com.example.R
import com.example.model.NoteEntity
import com.example.model.ProjectEntity
import com.example.model.TaskEntity
import com.example.model.TaskStatus
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

private const val TAG = "TaskRepository"

class TaskRepository(
    private val firestore: FirebaseFirestore
) {
    // Secondary constructor resolving the custom databaseId configured during Firebase setup
    constructor(context: Context) : this(
        resolveFirestore(context)
    )

    companion object {
        private fun resolveFirestore(context: Context): FirebaseFirestore {
            val databaseId = try {
                context.getString(R.string.firestore_database_id)
            } catch (e: Exception) {
                ""
            }
            return if (databaseId.isNotBlank()) {
                FirebaseFirestore.getInstance(FirebaseApp.getInstance(), databaseId)
            } else {
                FirebaseFirestore.getInstance()
            }
        }
    }

    private fun userRef(userId: String) = firestore.collection("users").document(userId)
    private fun tasksCollection(userId: String) = userRef(userId).collection("tasks")
    private fun projectsCollection(userId: String) = userRef(userId).collection("projects")
    private fun notesCollection(userId: String) = userRef(userId).collection("notes")

    /**
     * Real-time stream of all tasks for the authenticated user.
     */
    fun getTasksFlow(userId: String): Flow<List<TaskEntity>> {
        if (userId.isBlank()) return flowOf(emptyList())

        return callbackFlow {
            val listener = tasksCollection(userId)
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.e(TAG, "Error listening to tasks for user $userId", error)
                        return@addSnapshotListener
                    }
                    if (snapshot != null) {
                        val tasks = snapshot.documents.mapNotNull { doc ->
                            try {
                                doc.toObject(TaskEntity::class.java)?.copy(id = doc.id)
                            } catch (e: Exception) {
                                Log.e(TAG, "Failed to deserialize task: ${doc.id}", e)
                                null
                            }
                        }
                        trySend(tasks)
                    }
                }
            awaitClose { listener.remove() }
        }
    }

    /**
     * Real-time stream of all projects for the authenticated user.
     */
    fun getProjectsFlow(userId: String): Flow<List<ProjectEntity>> {
        if (userId.isBlank()) return flowOf(emptyList())

        return callbackFlow {
            val listener = projectsCollection(userId)
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.e(TAG, "Error listening to projects for user $userId", error)
                        return@addSnapshotListener
                    }
                    if (snapshot != null) {
                        val projects = snapshot.documents.mapNotNull { doc ->
                            try {
                                doc.toObject(ProjectEntity::class.java)?.copy(id = doc.id)
                            } catch (e: Exception) {
                                Log.e(TAG, "Failed to deserialize project: ${doc.id}", e)
                                null
                            }
                        }
                        trySend(projects)
                    }
                }
            awaitClose { listener.remove() }
        }
    }

    /**
     * Real-time stream of all notes for the authenticated user.
     */
    fun getNotesFlow(userId: String): Flow<List<NoteEntity>> {
        if (userId.isBlank()) return flowOf(emptyList())

        return callbackFlow {
            val listener = notesCollection(userId)
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.e(TAG, "Error listening to notes for user $userId", error)
                        return@addSnapshotListener
                    }
                    if (snapshot != null) {
                        val notes = snapshot.documents.mapNotNull { doc ->
                            try {
                                doc.toObject(NoteEntity::class.java)?.copy(id = doc.id)
                            } catch (e: Exception) {
                                Log.e(TAG, "Failed to deserialize note: ${doc.id}", e)
                                null
                            }
                        }
                        trySend(notes)
                    }
                }
            awaitClose { listener.remove() }
        }
    }

    /**
     * Insert or replace a task under /users/{userId}/tasks/{taskId}
     */
    suspend fun insertTask(userId: String, task: TaskEntity): String = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot insert task without authenticated user" }
        val collection = tasksCollection(userId)
        val docRef = if (task.id.isNotBlank()) collection.document(task.id) else collection.document()
        val toSave = task.copy(id = docRef.id)
        docRef.set(toSave, SetOptions.merge()).await()
        docRef.id
    }

    /**
     * Update an existing task under /users/{userId}/tasks/{taskId}
     */
    suspend fun updateTask(userId: String, task: TaskEntity) = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot update task without authenticated user" }
        require(task.id.isNotBlank()) { "Cannot update task without document ID" }
        tasksCollection(userId).document(task.id).set(task, SetOptions.merge()).await()
    }

    /**
     * Delete a task by ID under /users/{userId}/tasks/{taskId}
     */
    suspend fun deleteTaskById(userId: String, taskId: String) = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot delete task without authenticated user" }
        require(taskId.isNotBlank()) { "Cannot delete task with blank ID" }
        tasksCollection(userId).document(taskId).delete().await()
    }

    /**
     * Update status of a task
     */
    suspend fun updateTaskStatus(userId: String, task: TaskEntity, newStatus: TaskStatus) = withContext(Dispatchers.IO) {
        val completedAt = if (newStatus == TaskStatus.FINISHED) System.currentTimeMillis() else null
        updateTask(userId, task.copy(status = newStatus, completedAtMillis = completedAt))
    }

    /**
     * Toggle completion of a task
     */
    suspend fun toggleTaskComplete(userId: String, task: TaskEntity) = withContext(Dispatchers.IO) {
        val nextStatus = if (task.status == TaskStatus.FINISHED) TaskStatus.NEW else TaskStatus.FINISHED
        updateTaskStatus(userId, task, nextStatus)
    }

    /**
     * Schedule a task for a specific date
     */
    suspend fun scheduleTaskForDate(userId: String, task: TaskEntity, dateMillis: Long) = withContext(Dispatchers.IO) {
        updateTask(
            userId,
            task.copy(
                dueDateMillis = dateMillis,
                status = TaskStatus.SCHEDULED,
                isWaitingList = false
            )
        )
    }

    /**
     * Clear all completed tasks in a given project (or all if project is blank)
     */
    suspend fun clearCompletedTasks(userId: String, project: String): Int = withContext(Dispatchers.IO) {
        if (userId.isBlank()) return@withContext 0
        val snapshot = tasksCollection(userId)
            .whereEqualTo("status", TaskStatus.FINISHED.name)
            .get()
            .await()

        val matchingDocs = snapshot.documents.filter { doc ->
            if (project.isBlank()) true else doc.getString("category")?.equals(project, ignoreCase = true) == true
        }

        if (matchingDocs.isEmpty()) return@withContext 0

        val batch = firestore.batch()
        matchingDocs.forEach { batch.delete(it.reference) }
        batch.commit().await()
        matchingDocs.size
    }

    /**
     * Insert a new project under /users/{userId}/projects/{projectId}
     */
    suspend fun insertProject(userId: String, name: String, colorHex: String = "#0284C7") = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot insert project without authenticated user" }
        val cleanName = name.trim()
        if (cleanName.isBlank()) return@withContext

        // Check if project already exists
        val existing = projectsCollection(userId)
            .whereEqualTo("name", cleanName)
            .get()
            .await()

        if (existing.isEmpty) {
            val docRef = projectsCollection(userId).document()
            val project = ProjectEntity(
                id = docRef.id,
                name = cleanName,
                colorHex = colorHex,
                createdAt = System.currentTimeMillis()
            )
            docRef.set(project).await()
        }
    }

    /**
     * Delete a project and optionally associated tasks/notes
     */
    suspend fun deleteProject(userId: String, projectName: String) = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot delete project without authenticated user" }
        val cleanName = projectName.trim()
        val projects = projectsCollection(userId).whereEqualTo("name", cleanName).get().await()

        val batch = firestore.batch()
        projects.documents.forEach { batch.delete(it.reference) }

        // Also delete tasks under this project
        val tasks = tasksCollection(userId).whereEqualTo("category", cleanName).get().await()
        tasks.documents.forEach { batch.delete(it.reference) }

        // Also delete notes under this project
        val notes = notesCollection(userId).whereEqualTo("project", cleanName).get().await()
        notes.documents.forEach { batch.delete(it.reference) }

        batch.commit().await()
    }

    /**
     * Insert or update a note under /users/{userId}/notes/{noteId}
     */
    suspend fun insertNote(userId: String, note: NoteEntity): String = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot insert note without authenticated user" }
        val collection = notesCollection(userId)
        val docRef = if (note.id.isNotBlank()) collection.document(note.id) else collection.document()
        val toSave = note.copy(id = docRef.id)
        docRef.set(toSave, SetOptions.merge()).await()
        docRef.id
    }

    /**
     * Update an existing note
     */
    suspend fun updateNote(userId: String, note: NoteEntity) = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot update note without authenticated user" }
        require(note.id.isNotBlank()) { "Cannot update note without document ID" }
        notesCollection(userId).document(note.id).set(note, SetOptions.merge()).await()
    }

    /**
     * Delete a note by ID
     */
    suspend fun deleteNoteById(userId: String, noteId: String) = withContext(Dispatchers.IO) {
        require(userId.isNotBlank()) { "Cannot delete note without authenticated user" }
        require(noteId.isNotBlank()) { "Cannot delete note with blank ID" }
        notesCollection(userId).document(noteId).delete().await()
    }

    /**
     * Clear all user data: deletes all tasks, projects, notes for this user.
     * Restores fresh clean slate.
     */
    suspend fun clearAllData(userId: String) = withContext(Dispatchers.IO) {
        if (userId.isBlank()) return@withContext

        val tasks = tasksCollection(userId).get().await()
        val projects = projectsCollection(userId).get().await()
        val notes = notesCollection(userId).get().await()

        val allDocs = tasks.documents + projects.documents + notes.documents
        if (allDocs.isEmpty()) return@withContext

        // Firestore batch max size is 500
        allDocs.chunked(400).forEach { chunk ->
            val batch = firestore.batch()
            chunk.forEach { batch.delete(it.reference) }
            batch.commit().await()
        }
    }
}
