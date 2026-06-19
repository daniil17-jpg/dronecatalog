from pathlib import Path
import sqlite3


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATABASE_PATH = PROJECT_ROOT / "data" / "rf_drone_catalog.sqlite3"
DRONE_IMAGES_DIR = PROJECT_ROOT / "drone-images"


def get_connection():
    if not DATABASE_PATH.exists():
        raise RuntimeError(f"SQLite database not found: {DATABASE_PATH}")

    database_uri = f"{DATABASE_PATH.resolve().as_uri()}?mode=ro"
    connection = sqlite3.connect(database_uri, uri=True, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA query_only = ON")

    try:
        yield connection
    finally:
        connection.close()


def row_to_dict(row):
    return dict(row) if row is not None else None
