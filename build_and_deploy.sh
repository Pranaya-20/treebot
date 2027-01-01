#!/bin/bash
set -e

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REGION=$(aws configure get region)
ECR_REPO_NAME=zoe-depth-sagemaker

echo "Building Docker image for ZoeDepth..."

# Create ECR repository if not exists
aws ecr describe-repositories --repository-names $ECR_REPO_NAME || aws ecr create-repository --repository-name $ECR_REPO_NAME

# Build and push
IMAGE_URI="$ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/$ECR_REPO_NAME:latest"
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com
docker build -t $ECR_REPO_NAME .
docker tag $ECR_REPO_NAME:latest $IMAGE_URI
docker push $IMAGE_URI

echo "Creating SageMaker endpoint..."

# Deploy model to SageMaker
aws sagemaker create-model     --model-name zoe-depth-model     --primary-container Image=$IMAGE_URI     --execution-role-arn <YOUR_SAGEMAKER_ROLE_ARN>

aws sagemaker create-endpoint-config     --endpoint-config-name zoe-depth-config     --production-variants VariantName=AllTraffic,ModelName=zoe-depth-model,InstanceType=ml.m5.large,InitialInstanceCount=1

aws sagemaker create-endpoint     --endpoint-name zoe-depth-endpoint     --endpoint-config-name zoe-depth-config

echo "Deployment complete. Endpoint: zoe-depth-endpoint"
