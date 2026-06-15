"""
Script to create the 'retinadb' PostgreSQL database.
Run: py create_db.py [password]

Tries common passwords if none given.
"""
import sys
import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT

DB_USER = "postgres"
DB_HOST = "localhost"
DB_PORT = 5432
DB_NAME = "retinadb"

# Try passwords: from argument, then common ones
candidates = []
if len(sys.argv) > 1:
    candidates = [sys.argv[1]]
else:
    candidates = ["postgres", "admin", "password", "root", "1234", "12345", "", "vaibh", "vaibhav"]

success_pw = None
for pw in candidates:
    try:
        conn = psycopg2.connect(dbname="postgres", user=DB_USER, password=pw, host=DB_HOST, port=DB_PORT)
        success_pw = pw
        break
    except psycopg2.OperationalError:
        continue

if success_pw is None:
    print("FAILED: Could not connect to PostgreSQL with any common password.")
    print("Run this script with your postgres password as an argument:")
    print("  py create_db.py YOUR_PASSWORD")
    print("")
    print("Then update e:\\eye\\backend\\.env with: DB_PASSWORD=YOUR_PASSWORD")
    sys.exit(1)

conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
cur = conn.cursor()
cur.execute("SELECT 1 FROM pg_database WHERE datname = %s;", (DB_NAME,))
if cur.fetchone():
    print(f"OK: Database '{DB_NAME}' already exists.")
else:
    cur.execute(f'CREATE DATABASE "{DB_NAME}";')
    print(f"OK: Database '{DB_NAME}' created successfully.")

cur.close()
conn.close()

print(f"Connected with password: {success_pw!r}")
print(f"\nUpdate e:\\eye\\backend\\.env:")
print(f"  DB_PASSWORD={success_pw}")
print(f"\nThen run: py manage.py migrate")
