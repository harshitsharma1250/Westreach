"""All tunable constants for Epoch's simplified model live here.

Money is stored as integer minor units: 1 currency unit = MONEY_UNIT minor units.
These values are illustrative, not calibrated to any real economy.
"""
import os
from pathlib import Path

SCHEMA_VERSION = 1
SERVER_DIR = Path(__file__).resolve().parents[1]
DATA_FILE = Path(os.environ.get("EPOCH_DATA_FILE", SERVER_DIR / "data" / "world.json"))
DEFAULT_SEED = int(os.environ.get("EPOCH_SEED", "42"))

# --- World -----------------------------------------------------------------
MONEY_UNIT = 100
START_TREASURY = 500_000_000 * MONEY_UNIT
MAX_MONTHS = 240                       # horizon of this foundation (20 years); >= 120 required
SECTORS = ("infrastructure", "education", "healthcare", "industry")
DEVELOPMENT_WEIGHTS = {"infrastructure": 0.30, "education": 0.20, "healthcare": 0.20, "industry": 0.30}
STAGE_THRESHOLDS = (34.0, 67.0)        # development index below/above -> visual stage 1/2/3

# --- Investment effect -----------------------------------------------------
EFFECT_MONTHS = 12                     # an investment is applied in equal tranches over this many months
POINT_COST = 12_000_000 * MONEY_UNIT   # money for +1 sector point at level 0, in a city of REFERENCE_POPULATION
REFERENCE_POPULATION = 100_000
MIN_POP_SCALE = 0.25                   # cost scaling floor for very small cities
SECTOR_DECAY = 0.03                    # sector points lost per month without upkeep

# --- Economy ---------------------------------------------------------------
LABOUR_FORCE_SHARE = 0.60
BASE_OUTPUT_PER_CAPITA = 2_000 * MONEY_UNIT   # per month, at productivity 1.0
PRODUCTIVITY_BASE = 0.60
PRODUCTIVITY_PER_POINT = 0.012                # per point of development index (0-100)
UNEMPLOYMENT_MIN = 5.0                        # percent
UNEMPLOYMENT_MAX = 22.0
UNEMPLOYMENT_ADJUST = 0.10                    # share of the gap to target closed each month
JOB_WEIGHTS = {"industry": 0.40, "infrastructure": 0.30, "education": 0.30}
POP_GROWTH_BASE = -0.0005                     # monthly rate at development 0
POP_GROWTH_DEVELOPMENT = 0.0020               # added at development 100
POP_GROWTH_HEALTH = 0.0005                    # added at healthcare 100
POP_CAPACITY_MULTIPLE = 3.0                   # growth fades to zero as population nears start * this
INFLATION_BASE = 0.0010                       # monthly price-index growth
INFLATION_TIGHT_LABOUR = 0.0030               # extra when unemployment is at its minimum
INFLATION_INFRASTRUCTURE = -0.0008            # relief at infrastructure 100
INFLATION_MIN = -0.005
INFLATION_MAX = 0.010
REVENUE_RATE = 0.20                           # treasury revenue as a share of monthly output
