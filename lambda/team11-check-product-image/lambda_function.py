import urllib.parse
import boto3
from botocore.exceptions import ClientError

s3 = boto3.client('s3')

INCOMING_PREFIX = 'incoming/products/'
ACCEPTED_PREFIX = 'products/'
REJECTED_PREFIX = 'rejected/'
ALLOWED_EXTENSIONS = ('.jpg', '.jpeg', '.png', '.webp')
MAX_BYTES = 5 * 1024 * 1024  # 5 MB


def lambda_handler(event, context):
    """Validate uploaded vendor product images and route them to products/ or rejected/."""
    for record in event.get('Records', []):
        bucket = record['s3']['bucket']['name']
        key = urllib.parse.unquote_plus(record['s3']['object']['key'])

        if not key.startswith(INCOMING_PREFIX):
            print(f'skipped {key} (outside {INCOMING_PREFIX})')
            continue

        filename = key.split('/')[-1]
        if not filename:
            print(f'skipped {key} (empty filename)')
            continue

        try:
            size = s3.head_object(Bucket=bucket, Key=key)['ContentLength']
        except ClientError:
            # S3 can deliver the same event more than once; skip if already moved.
            print(f'already handled {key}')
            continue

        is_valid = filename.lower().endswith(ALLOWED_EXTENSIONS) and 0 < size <= MAX_BYTES
        target_prefix = ACCEPTED_PREFIX if is_valid else REJECTED_PREFIX
        target_key = f'{target_prefix}{filename}'

        s3.copy_object(
            Bucket=bucket,
            Key=target_key,
            CopySource={'Bucket': bucket, 'Key': key},
        )
        s3.delete_object(Bucket=bucket, Key=key)

        status = 'accepted' if is_valid else 'rejected'
        print(f'{status} {key} ({size} bytes) -> {target_key}')
