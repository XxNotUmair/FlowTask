package com.example.model

data class NoteEntity(
    val id: String = "",
    val title: String = "",
    val content: String = "",
    val project: String = "",
    val isPinned: Boolean = false,
    val colorHex: String = "#FEF3C7", // Soft warm note card color
    val createdAtMillis: Long = System.currentTimeMillis(),
    val updatedAtMillis: Long = System.currentTimeMillis()
)
