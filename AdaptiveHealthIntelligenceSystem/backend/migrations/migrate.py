"""
Run database migrations to update the schema.
Execute: python -m backend.migrations.migrate
"""
import sqlite3
import os

DB_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "adaptive_health.db"
)

def run_migrations():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Check existing columns
    cursor.execute("PRAGMA table_info(chat_messages)")
    cols = {row[1] for row in cursor.fetchall()}

    # Add images column if missing
    if "images" not in cols:
        cursor.execute("ALTER TABLE chat_messages ADD COLUMN images TEXT")
        print("✓ Added 'images' column to chat_messages")
    else:
        print("- 'images' column already exists")

    # Add image_analysis column if missing
    if "image_analysis" not in cols:
        cursor.execute("ALTER TABLE chat_messages ADD COLUMN image_analysis TEXT")
        print("✓ Added 'image_analysis' column to chat_messages")
    else:
        print("- 'image_analysis' column already exists")

    conn.commit()
    conn.close()
    print("✓ Migration complete")

if __name__ == "__main__":
    run_migrations()
