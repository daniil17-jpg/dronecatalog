from pydantic import BaseModel, Field


class Category(BaseModel):
    id: int
    name: str


class EngineType(BaseModel):
    id: int
    name: str


class DroneImage(BaseModel):
    id: int
    path: str
    image_order: int
    is_main: bool


class DroneListItem(BaseModel):
    id: int
    name: str
    slug: str
    category_id: int
    category: str
    weight_kg: float | None = None
    wingspan_m: float | None = None
    speed_kmh: float | None = None
    ceiling_m: float | None = None
    range_km: float | None = None
    endurance_h: float | None = None
    engine_count: int | None = None
    engine_type_id: int | None = None
    engine_type: str | None = None
    payload_kg: float | None = None
    warhead_kg: float | None = None
    price_usd: int | None = None
    main_image_path: str | None = None
    images: list[DroneImage] = Field(default_factory=list)


class DroneDetail(DroneListItem):
    images: list[DroneImage]
