import boto3
import base64

def test_zoe_depth(image_path):
    runtime = boto3.client("sagemaker-runtime")
    with open(image_path, "rb") as f:
        payload = base64.b64encode(f.read()).decode('utf-8')

    response = runtime.invoke_endpoint(
        EndpointName="zoe-depth-endpoint",
        ContentType="application/json",
        Body='{"body": "' + payload + '"}'
    )
    return response['Body'].read().decode()
