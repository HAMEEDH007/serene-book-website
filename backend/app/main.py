from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base, SessionLocal, engine, get_db
from app.models import Book
from app.routers import admin, auth, books, cart, orders, shelf
from app.seed import seed_database
from app.services.covers import render_book_cover_svg


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
    yield


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(books.router)
app.include_router(shelf.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(admin.router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "serene-book-api"}


@app.get("/api/covers/{slug}.svg")
def get_book_cover_svg(slug: str, db: Annotated[Session, Depends(get_db)]) -> Response:
    book = db.scalar(select(Book).where(Book.slug == slug))
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cover not found.")
    svg = render_book_cover_svg(
        title=book.title,
        author=book.author,
        genre=book.genre,
        palette_key=book.cover_palette,
    )
    return Response(content=svg, media_type="image/svg+xml", headers={"Cache-Control": "public, max-age=3600"})
