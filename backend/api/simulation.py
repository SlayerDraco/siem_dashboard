"""Simulation API - Trigger attack scenarios"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from core.security import get_current_user, require_admin, User
from simulation.engine import run_scenario, SCENARIOS

router = APIRouter()


class ScenarioRequest(BaseModel):
    scenario: str
    attacker_ip: Optional[str] = None
    target_ip: Optional[str] = None
    count: Optional[int] = None
    attempts: Optional[int] = None


@router.get("/scenarios")
async def list_scenarios(current_user: User = Depends(get_current_user)):
    """List available simulation scenarios"""
    return {
        "scenarios": [
            {"id": "ssh_brute_force", "name": "SSH Brute Force Attack", "description": "Simulates repeated SSH authentication failures"},
            {"id": "web_attack", "name": "Web Application Attack", "description": "SQL injection, XSS, path traversal attempts"},
            {"id": "port_scan", "name": "Network Port Scan", "description": "Attacker scanning for open ports"},
            {"id": "privilege_escalation", "name": "Privilege Escalation", "description": "Brute force followed by sudo commands"},
            {"id": "normal_traffic", "name": "Normal Traffic", "description": "Baseline benign HTTP traffic"},
        ]
    }


@router.post("/run")
async def run_simulation(
    request: ScenarioRequest,
    current_user: User = Depends(get_current_user),
):
    """Run a simulation scenario"""
    if request.scenario not in SCENARIOS:
        raise HTTPException(status_code=400, detail=f"Unknown scenario: {request.scenario}")

    kwargs = {}
    if request.attacker_ip:
        kwargs["attacker_ip"] = request.attacker_ip
    if request.target_ip:
        kwargs["target_ip"] = request.target_ip
    if request.count:
        kwargs["count"] = request.count
    if request.attempts:
        kwargs["attempts"] = request.attempts

    count = await run_scenario(request.scenario, **kwargs)
    return {"status": "queued", "log_count": count, "scenario": request.scenario}


@router.post("/full-attack")
async def run_full_attack(current_user: User = Depends(get_current_user)):
    """Run a full realistic attack chain"""
    import asyncio
    total = 0
    for scenario in ["port_scan", "ssh_brute_force", "privilege_escalation", "web_attack"]:
        count = await run_scenario(scenario)
        total += count
        await asyncio.sleep(0.5)

    return {"status": "queued", "total_logs": total, "scenarios": 4}
