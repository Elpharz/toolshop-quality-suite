#!/usr/bin/env python3
"""Run the SQL data-integrity checks in sql/checks/.

Each check is a SELECT that returns the violating rows, so zero rows means pass.

  python3 sql/run_checks.py --controls
      Offline self-test on SQLite: the golden fixture must pass every check and the faulty
      fixture must fail every check. Needs only the Python standard library.

  python3 sql/run_checks.py --mysql-cmd "docker compose -p toolshop exec -T <db-service> mariadb -uUSER -pPASS toolshop"
      Live run: pipes each check into that client command (batch mode, -N) and fails on any row.
"""
import argparse, pathlib, shlex, sqlite3, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent
CHECKS = sorted((ROOT / "checks").glob("*.sql"))


def sqlite_rows(fixture: str, sql: str):
    db = sqlite3.connect(":memory:")
    db.executescript((ROOT / "fixtures" / "schema-min.sql").read_text())
    db.executescript((ROOT / "fixtures" / fixture).read_text())
    return db.execute(sql).fetchall()


def controls() -> int:
    bad = 0
    for check in CHECKS:
        sql = check.read_text()
        g, f = sqlite_rows("golden.sql", sql), sqlite_rows("faulty.sql", sql)
        ok = not g and bool(f)
        bad += not ok
        print(f"{'PASS' if ok else 'FAIL'}  {check.name}: golden {len(g)} rows, faulty {len(f)} rows")
    print(f"controls: {len(CHECKS) - bad}/{len(CHECKS)} checks behave (golden clean, faulty caught)")
    return 1 if bad else 0


def live(cmd: str) -> int:
    bad = 0
    for check in CHECKS:
        out = subprocess.run(shlex.split(cmd) + ["-N", "-B"], input=check.read_text(),
                             capture_output=True, text=True)
        if out.returncode != 0:
            print(f"ERROR {check.name}: {out.stderr.strip()}")
            bad += 1
            continue
        rows = [r for r in out.stdout.splitlines() if r.strip()]
        bad += bool(rows)
        print(f"{'FAIL' if rows else 'PASS'}  {check.name}: {len(rows)} violating rows")
        for r in rows[:5]:
            print(f"      {r}")
    return 1 if bad else 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--controls", action="store_true")
    g.add_argument("--mysql-cmd")
    a = ap.parse_args()
    sys.exit(controls() if a.controls else live(a.mysql_cmd))
