"""Start over with a fresh world: python -m app.new_world [--seed N]. Overwrites the saved world."""
import argparse

from app import config
from app.modules.world.generation import new_world
from app.modules.world.schema import validate_state
from app.storage import JsonFileRepository

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=config.DEFAULT_SEED)
    args = parser.parse_args()
    JsonFileRepository(config.DATA_FILE, validate_state).save(new_world(args.seed))
    print(f"Created a new world (seed {args.seed}) at {config.DATA_FILE}")
