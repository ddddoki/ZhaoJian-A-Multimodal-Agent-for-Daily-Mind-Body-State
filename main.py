from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

import models
from database import engine
from routers import login, user, record, wearable, action, support

models.Base.metadata.create_all(bind=engine)


def _migrate():
    """幂等补齐已有表缺失的列（create_all 不会给已存在的表加列）。"""
    with engine.connect() as conn:
        cols = [r[1] for r in conn.execute(text("PRAGMA table_info(records)"))]
        additions = {
            "recorded_at": "DATETIME",
            "temperature": "FLOAT",
            "health_score": "INTEGER",
            "is_warning": "INTEGER DEFAULT 0",
        }
        for col, decl in additions.items():
            if col not in cols:
                conn.execute(text(f"ALTER TABLE records ADD COLUMN {col} {decl}"))
        conn.commit()


_migrate()

app = FastAPI(title="照见后端")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(login.router)
app.include_router(user.router)
app.include_router(record.router)
app.include_router(record.warning_router)
app.include_router(wearable.router)
app.include_router(action.router)
app.include_router(support.router)