import argparse
import os
import sys

import pytest

from . import events

PLUGIN = "qi_runner.plugin"
EXIT_USAGE = 2


def main() -> int:
    parser = argparse.ArgumentParser(prog="qi_runner")
    parser.add_argument("script", help="Path to the pytest file to run")
    args = parser.parse_args()
    if not os.path.isfile(args.script):
        print(f"Script not found: {args.script}", file=sys.stderr)
        return EXIT_USAGE

    sys.stdout.flush()
    events_stream = os.fdopen(os.dup(sys.stdout.fileno()), "w", encoding="utf-8", buffering=1)
    os.dup2(sys.stderr.fileno(), sys.stdout.fileno())
    events.bind(events_stream)
    sys.stdout = sys.stderr
    return int(
        pytest.main(
            [
                args.script,
                "-p",
                PLUGIN,
                "-p",
                "no:cacheprovider",
                "--no-header",
                "-q",
                "-rN",
                "--tb=short",
            ]
        )
    )


if __name__ == "__main__":
    sys.exit(main())
