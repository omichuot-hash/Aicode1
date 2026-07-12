from typing import AsyncGenerator
import socket
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import declarative_base
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.dialects.postgresql import JSONB
from services.orchestrator.config import settings

@compiles(JSONB, "sqlite")
def compile_jsonb_sqlite(type_, compiler, **kw):
    return "JSON"

DATABASE_URL = settings.DATABASE_URL
is_sqlite = DATABASE_URL.startswith("sqlite")

if not is_sqlite:
    # Check if PostgreSQL is actually listening on localhost/target host
    postgres_running = False
    try:
        host = "localhost"
        port = 5432
        # Simple parser forDATABASE_URL
        if "@" in DATABASE_URL:
            host_port = DATABASE_URL.split("@")[1].split("/")[0]
            if ":" in host_port:
                host, port_str = host_port.split(":")
                port = int(port_str)
            else:
                host = host_port
        
        s = socket.create_connection((host, port), timeout=1)
        s.close()
        postgres_running = True
    except Exception:
        postgres_running = False

    if not postgres_running:
        # Fallback to local SQLite database file
        DATABASE_URL = "sqlite+aiosqlite:///filmai_studio_dev.db"
        is_sqlite = True

# Create async engine with connection pooling enabled for PostgreSQL, or standard engine for SQLite
if is_sqlite:
    engine = create_async_engine(DATABASE_URL)
else:
    engine = create_async_engine(
        DATABASE_URL,
        pool_size=20,
        max_overflow=10,
        pool_pre_ping=True
    )

# Async session factory
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False
)

Base = declarative_base()

# DB dependency for FastAPI routers
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
