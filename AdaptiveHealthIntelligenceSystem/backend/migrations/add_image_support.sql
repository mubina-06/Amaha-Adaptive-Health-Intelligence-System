-- Add image support to chat_messages table
-- Run this migration to add image columns to existing database

-- Add images column to store comma-separated image URLs or base64 data
ALTER TABLE chat_messages ADD COLUMN images TEXT;

-- Add image_analysis column to store analysis results
ALTER TABLE chat_messages ADD COLUMN image_analysis TEXT;
