"""
Pytest configuration for ClipForge AI Backend Tests
"""

import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

os.environ["TESTING"] = "true"

# Ensure backend root is on sys.path
backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

from app.main import app
from app.database import init_db, get_connection

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    """Initializes the database before running tests."""
    init_db()
    yield

@pytest.fixture
def client():
    """Provides a TestClient for making API requests."""
    return TestClient(app)
