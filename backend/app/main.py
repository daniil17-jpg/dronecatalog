from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import sqlite3

from .database import DRONE_IMAGES_DIR, get_connection, row_to_dict
from .schemas import Category, DroneDetail, DroneListItem, EngineType


app = FastAPI(title="RF Drone Catalog API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

app.mount(
    "/drone-images",
    StaticFiles(directory=DRONE_IMAGES_DIR, check_dir=True),
    name="drone-images",
)


DRONE_SELECT = """
SELECT
    d.id,
    d.name,
    d.slug,
    d.category_id,
    c.name AS category,
    d.weight_kg,
    d.wingspan_m,
    d.speed_kmh,
    d.ceiling_m,
    d.range_km,
    d.endurance_h,
    d.engine_count,
    d.engine_type_id,
    et.name AS engine_type,
    d.payload_kg,
    d.warhead_kg,
    d.price_usd,
    i.path AS main_image_path
FROM drones d
JOIN categories c ON c.id = d.category_id
LEFT JOIN engine_types et ON et.id = d.engine_type_id
LEFT JOIN images i ON i.drone_id = d.id AND i.is_main = 1
"""


def add_in_filter(where_parts, parameters, column, values):
    if not values:
        return

    placeholders = ", ".join("?" for _ in values)
    where_parts.append(f"{column} IN ({placeholders})")
    parameters.extend(values)


def add_numeric_filter(where_parts, parameters, column, operator, value):
    if value is None:
        return

    where_parts.append(f"{column} {operator} ?")
    parameters.append(value)


def filter_by_search(rows, search):
    normalized_search = search.strip().casefold() if search else ""
    if not normalized_search:
        return rows

    return [
        row
        for row in rows
        if normalized_search in row["name"].casefold()
    ]


def format_image(row):
    return {
        "id": row["id"],
        "path": row["path"],
        "image_order": row["image_order"],
        "is_main": bool(row["is_main"]),
    }


def attach_images(connection, drones):
    if not drones:
        return drones

    drone_ids = [drone["id"] for drone in drones]
    placeholders = ", ".join("?" for _ in drone_ids)
    image_rows = connection.execute(
        f"""
        SELECT id, drone_id, path, image_order, is_main
        FROM images
        WHERE drone_id IN ({placeholders})
        ORDER BY drone_id, image_order
        """,
        drone_ids,
    ).fetchall()

    images_by_drone_id = {drone_id: [] for drone_id in drone_ids}
    for image in image_rows:
        images_by_drone_id[image["drone_id"]].append(format_image(image))

    for drone in drones:
        drone["images"] = images_by_drone_id.get(drone["id"], [])

    return drones


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/categories", response_model=list[Category])
def get_categories(connection: sqlite3.Connection = Depends(get_connection)):
    rows = connection.execute(
        "SELECT id, name FROM categories ORDER BY id"
    ).fetchall()
    return [row_to_dict(row) for row in rows]


@app.get("/api/engine-types", response_model=list[EngineType])
def get_engine_types(connection: sqlite3.Connection = Depends(get_connection)):
    rows = connection.execute(
        "SELECT id, name FROM engine_types ORDER BY id"
    ).fetchall()
    return [row_to_dict(row) for row in rows]


@app.get("/api/drones", response_model=list[DroneListItem])
def get_drones(
    search: str | None = Query(default=None),
    category_id: Annotated[list[int] | None, Query()] = None,
    engine_type_id: Annotated[list[int] | None, Query()] = None,
    min_weight_kg: float | None = Query(default=None),
    max_weight_kg: float | None = Query(default=None),
    min_wingspan_m: float | None = Query(default=None),
    max_wingspan_m: float | None = Query(default=None),
    min_speed_kmh: float | None = Query(default=None),
    max_speed_kmh: float | None = Query(default=None),
    min_ceiling_m: float | None = Query(default=None),
    max_ceiling_m: float | None = Query(default=None),
    min_range_km: float | None = Query(default=None),
    max_range_km: float | None = Query(default=None),
    min_price_usd: int | None = Query(default=None),
    max_price_usd: int | None = Query(default=None),
    connection: sqlite3.Connection = Depends(get_connection),
):
    where_parts = []
    parameters = []

    add_in_filter(where_parts, parameters, "d.category_id", category_id)
    add_in_filter(where_parts, parameters, "d.engine_type_id", engine_type_id)
    add_numeric_filter(where_parts, parameters, "d.weight_kg", ">=", min_weight_kg)
    add_numeric_filter(where_parts, parameters, "d.weight_kg", "<=", max_weight_kg)
    add_numeric_filter(where_parts, parameters, "d.wingspan_m", ">=", min_wingspan_m)
    add_numeric_filter(where_parts, parameters, "d.wingspan_m", "<=", max_wingspan_m)
    add_numeric_filter(where_parts, parameters, "d.speed_kmh", ">=", min_speed_kmh)
    add_numeric_filter(where_parts, parameters, "d.speed_kmh", "<=", max_speed_kmh)
    add_numeric_filter(where_parts, parameters, "d.ceiling_m", ">=", min_ceiling_m)
    add_numeric_filter(where_parts, parameters, "d.ceiling_m", "<=", max_ceiling_m)
    add_numeric_filter(where_parts, parameters, "d.range_km", ">=", min_range_km)
    add_numeric_filter(where_parts, parameters, "d.range_km", "<=", max_range_km)
    add_numeric_filter(where_parts, parameters, "d.price_usd", ">=", min_price_usd)
    add_numeric_filter(where_parts, parameters, "d.price_usd", "<=", max_price_usd)

    query = DRONE_SELECT
    if where_parts:
        query += "\nWHERE " + " AND ".join(where_parts)
    query += "\nORDER BY d.id"

    rows = [
        row_to_dict(row)
        for row in connection.execute(query, parameters).fetchall()
    ]

    rows = filter_by_search(rows, search)

    return attach_images(connection, rows)


@app.get("/api/drones/{slug}", response_model=DroneDetail)
def get_drone_detail(
    slug: str,
    connection: sqlite3.Connection = Depends(get_connection),
):
    row = connection.execute(
        DRONE_SELECT + "\nWHERE d.slug = ?\nORDER BY d.id",
        (slug,),
    ).fetchone()

    drone = row_to_dict(row)
    if drone is None:
        raise HTTPException(status_code=404, detail="Drone not found")

    image_rows = connection.execute(
        """
        SELECT id, path, image_order, is_main
        FROM images
        WHERE drone_id = ?
        ORDER BY image_order
        """,
        (drone["id"],),
    ).fetchall()

    drone["images"] = [format_image(image) for image in image_rows]

    return drone
