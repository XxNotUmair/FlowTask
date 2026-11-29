package com.example.model

enum class TaskStatus(val label: String) {
    NEW("New task"),
    SCHEDULED("Scheduled"),
    ONGOING("In progress"),
    FINISHED("Completed")
}

enum class TaskPriority(val label: String, val weight: Int) {
    HIGH("High", 3),
    MEDIUM("Medium", 2),
    LOW("Low", 1)
}

enum class TaskSortOption(val label: String) {
    DEFAULT("Default"),
    DUE_DATE_ASC("Date (Earliest)"),
    DUE_DATE_DESC("Date (Latest)"),
    PRIORITY_HIGH_FIRST("Priority (High to Low)"),
    TITLE_AZ("Title (A to Z)"),
    CREATED_DESC("Recently Added")
}

data class ProjectEntity(
    val id: String = "",
    val name: String = "",
    val colorHex: String = "#0284C7",
    val createdAt: Long = System.currentTimeMillis()
)

data class TaskEntity(
    val id: String = "",
    val title: String = "",
    val description: String = "",
    val status: TaskStatus = TaskStatus.NEW,
    val priority: TaskPriority = TaskPriority.MEDIUM,
    val category: String = "Website Development", // Project name
    val tag: String? = null, // e.g. "Feedback", "Bug", "Dev", "Review"
    val checklistTotal: Int = 0, // e.g. 7
    val checklistCompleted: Int = 0, // e.g. 0
    val assigneeName: String = "",
    val assigneeColorHex: String = "#8B5CF6", // Background for avatar
    val cardColorHex: String = "#D4EDFE", // Soft pastel background matching Bordio style
    val estimatedMinutes: Int = 30,
    val isWaitingList: Boolean = false,
    val dueDateMillis: Long? = null,
    val createdAtMillis: Long = System.currentTimeMillis(),
    val completedAtMillis: Long? = null
) {
    fun formattedDuration(): String {
        return if (estimatedMinutes >= 60) {
            val hours = estimatedMinutes / 60
            val minutes = estimatedMinutes % 60
            if (minutes == 0) "${hours}h" else "${hours}h ${minutes}m"
        } else {
            "${estimatedMinutes}m"
        }
    }
}
