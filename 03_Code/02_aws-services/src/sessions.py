import json
import os
import re
from decimal import Decimal
from pathlib import Path

import boto3
import jsonschema
from boto3.dynamodb.conditions import Key
from botocore.config import Config

from api import respond

REGION = os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION", "ap-southeast-1")
table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])
s3 = boto3.client(
    "s3",
    region_name=REGION,
    endpoint_url=f"https://s3.{REGION}.amazonaws.com",
    config=Config(signature_version="s3v4"),
)
RAW_BUCKET = os.environ.get("RAW_BUCKET", "")
SCHEMA = json.loads((Path(__file__).parent / "active_session_schema.json").read_text())
USER_ID = "demo"  # shortcut: single user until Cognito is added
SESSION_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def raw_s3_key(session_id):
    if re.match(r"^\d{8}(?:_|$)", session_id):
        day = f"{session_id[:4]}-{session_id[4:6]}-{session_id[6:8]}"
        return f"raw/{USER_ID}/{day}/{session_id}.jsonl.gz"
    return f"raw/{USER_ID}/{session_id}.jsonl.gz"


def create_raw_upload_url(event):
    try:
        body = json.loads(event.get("body") or "")
    except json.JSONDecodeError as exc:
        return respond(400, {"error": str(exc)})
    session_id = body.get("session_id") if isinstance(body, dict) else None
    if not isinstance(session_id, str) or not SESSION_ID_RE.match(session_id):
        return respond(400, {"error": "invalid session_id"})
    bucket = RAW_BUCKET or os.environ.get("RAW_BUCKET", "")
    if not bucket:
        return respond(500, {"error": "RAW_BUCKET not configured"})
    key = raw_s3_key(session_id)
    url = s3.generate_presigned_url(
        "put_object",
        Params={"Bucket": bucket, "Key": key, "ContentType": "application/gzip"},
        ExpiresIn=900,
    )
    return respond(200, {"upload_url": url, "s3_key": key, "expires_in": 900})


def handler(event, context):
    if event["httpMethod"] == "POST":
        if event.get("resource") == "/sessions/raw-url" or event.get("path", "").endswith("/raw-url"):
            return create_raw_upload_url(event)
        try:
            session = json.loads(event["body"] or "", parse_float=Decimal)  # DynamoDB rejects float
            jsonschema.validate(session, SCHEMA)
        except (json.JSONDecodeError, jsonschema.ValidationError) as exc:
            return respond(400, {"error": getattr(exc, "message", str(exc))})
        # Same timestamp_start overwrites the same item, so a resend from the Pi never duplicates.
        table.put_item(Item={"user_id": USER_ID, **session,
                             "timestamp_start": session["metadata"]["timestamp_start"]})
        return respond(201, {"session_id": session["metadata"]["session_id"]})

    params = event.get("queryStringParameters") or {}
    resp = table.query(KeyConditionExpression=Key("user_id").eq(USER_ID),
                       ScanIndexForward=False, Limit=int(params.get("limit", 20)))
    return respond(200, resp["Items"])
