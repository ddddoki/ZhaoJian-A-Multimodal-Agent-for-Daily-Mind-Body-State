import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models import Record, Warning

router = APIRouter(prefix="/record", tags=["健康记录"])
warning_router = APIRouter(prefix="/warning", tags=["预警"])

# 提交记录需要传的数据
class RecordForm(BaseModel):
    username: str
    heart_rate: int       # 心率
    blood_pressure_high: int  # 收缩压（高压）
    blood_pressure_low: int   # 舒张压（低压）
    step: int             # 步数
    temperature: float    # 体温

# 新增一条健康记录
@router.post("/add")
def add_record(record: RecordForm, db: Session = Depends(get_db)):
    # 1. 存入 Record 表（落库全部提交字段）
    new_record = Record(
        username=record.username,
        heart_rate=record.heart_rate,
        blood_pressure_high=record.blood_pressure_high,
        blood_pressure_low=record.blood_pressure_low,
        step=record.step,
        temperature=record.temperature,
        recorded_at=datetime.utcnow(),
        health_score=100,
        is_warning=0,
    )
    db.add(new_record)
    db.flush()  # 拿到自增 record.id，但不提交事务

    # 2. 预警判定：心率>120 或 收缩压>140 或 体温>37.5，满足任意一项即触发
    warning_messages = []
    if record.heart_rate > 120:
        warning_messages.append(f"心率过高：{record.heart_rate} 次/分")
    if record.blood_pressure_high > 140:
        warning_messages.append(f"收缩压过高：{record.blood_pressure_high} mmHg")
    if record.temperature > 37.5:
        warning_messages.append(f"体温过高：{record.temperature} ℃")

    warning = None
    if warning_messages:
        new_record.is_warning = 1
        warning = Warning(
            student_username=record.username,
            warning_type="生理指标异常",
            reason="；".join(warning_messages) + f"（记录ID：{new_record.id}）",
            level="高",
            status="待关注",
        )
        db.add(warning)

    # 3. 统一提交
    db.commit()
    db.refresh(new_record)
    if warning is not None:
        db.refresh(warning)

    return {
        "msg": "记录添加成功",
        "warning_generated": warning is not None,
        "warning": warning,
        "data": new_record,
    }

# 根据用户名查询所有记录，按时间倒序（最新的在最前面）
@router.get("/list/{username}")
def get_record_list(username: str, db: Session = Depends(get_db)):
    records = (
        db.query(Record)
        .filter(Record.username == username)
        .order_by(Record.recorded_at.desc(), Record.id.desc())
        .all()
    )
    if not records:
        raise HTTPException(status_code=400, detail="暂无该用户记录")
    return {"msg": "查询成功", "count": len(records), "data": records}


# 查询某用户的全部预警记录，按创建时间倒序（最新的在最前面）
@warning_router.get("/list/{username}")
def get_warning_list(username: str, db: Session = Depends(get_db)):
    warnings = (
        db.query(Warning)
        .filter(Warning.student_username == username)
        .order_by(Warning.created_at.desc(), Warning.id.desc())
        .all()
    )
    if not warnings:
        raise HTTPException(status_code=400, detail="暂无该用户预警记录")
    return {"msg": "查询成功", "count": len(warnings), "data": warnings}


# 提交生理数据需要传的数据
class PhysiologicalForm(BaseModel):
    username: str               # 学生用户名
    heart_rate: int             # 心率
    blood_pressure_high: int    # 收缩压（高压）
    blood_pressure_low: int     # 舒张压（低压）
    step: int                   # 步数
    temperature: float          # 体温


def _higher_level(a: str, b: str) -> str:
    order = {"低": 0, "中": 1, "高": 2}
    return a if order.get(a, -1) >= order.get(b, -1) else b


# 提交生理数据：自动计算健康分，异常时生成预警
@router.post("/submit")
def submit_physiological(data: PhysiologicalForm, db: Session = Depends(get_db)):
    # 1. 先计算健康分与超标项（不依赖数据库）
    score = 100
    messages = []
    level = None

    # 心率阈值：正常 60-100，过低 <50 / 过高 >120 触发预警
    if data.heart_rate < 50:
        score -= 20
        messages.append(f"心率过低：{data.heart_rate} 次/分")
        level = _higher_level(level or "低", "中")
    elif data.heart_rate > 120:
        score -= 20
        messages.append(f"心率过高：{data.heart_rate} 次/分")
        level = _higher_level(level or "低", "中")
    elif data.heart_rate < 60 or data.heart_rate > 100:
        score -= 10

    # 体温阈值：正常 36.0-37.3，过低 <35 / 过高 >38 触发预警
    if data.temperature < 35.0:
        score -= 25
        messages.append(f"体温过低：{data.temperature} ℃")
        level = _higher_level(level or "低", "高")
    elif data.temperature > 38.0:
        score -= 25
        messages.append(f"体温过高：{data.temperature} ℃")
        level = _higher_level(level or "低", "高")
    elif data.temperature < 36.0 or data.temperature > 37.3:
        score -= 10

    # 血压阈值：正常 收缩压 90-140 / 舒张压 60-90，超出严重范围触发预警
    if data.blood_pressure_high > 160 or data.blood_pressure_high < 90 \
            or data.blood_pressure_low > 100 or data.blood_pressure_low < 50:
        score -= 25
        messages.append(f"血压异常：收缩压 {data.blood_pressure_high} / 舒张压 {data.blood_pressure_low}")
        if data.blood_pressure_high > 180 or data.blood_pressure_low > 110:
            level = _higher_level(level or "低", "高")
        else:
            level = _higher_level(level or "低", "中")
    elif data.blood_pressure_high > 140 or data.blood_pressure_low > 90 or data.blood_pressure_low < 60:
        score -= 10

    # 步数过少（久坐）轻微扣分
    if data.step < 1000:
        score -= 5

    score = max(0, min(100, score))

    # 2. 落库生理记录（全部提交字段 + 计算出的健康分 / 预警标记）
    new_record = Record(
        username=data.username,
        heart_rate=data.heart_rate,
        blood_pressure_high=data.blood_pressure_high,
        blood_pressure_low=data.blood_pressure_low,
        step=data.step,
        temperature=data.temperature,
        recorded_at=datetime.utcnow(),
        health_score=score,
        is_warning=1 if messages else 0,
    )
    db.add(new_record)
    db.flush()  # 拿到自增 record.id，供预警追溯

    # 3. 超标则生成一条 Warning 预警
    warning = None
    if messages:
        warning = Warning(
            student_username=data.username,
            warning_type="生理指标异常",
            reason="；".join(messages) + f"（记录ID：{new_record.id}）",
            level=level or "中",
            status="待关注",
        )
        db.add(warning)

    # 4. 统一提交，保证记录与预警要么都成功要么都回滚
    db.commit()
    db.refresh(new_record)
    if warning is not None:
        db.refresh(warning)

    return {
        "msg": "生理数据提交成功",
        "data": new_record,
        "warning_generated": bool(messages),
        "warning": warning,
    }