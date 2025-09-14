#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${GREEN}🚀 Helios Demo - Complete AWS Deployment${NC}"
echo "=========================================="
echo

# Check prerequisites
command -v aws >/dev/null 2>&1 || { echo -e "${RED}❌ AWS CLI required${NC}" >&2; exit 1; }
command -v gh >/dev/null 2>&1 || { echo -e "${RED}❌ GitHub CLI required${NC}" >&2; exit 1; }

# Verify AWS credentials
aws sts get-caller-identity >/dev/null 2>&1 || { echo -e "${RED}❌ AWS credentials not configured${NC}" >&2; exit 1; }

# Set variables
GITHUB_USERNAME="EdwardTang"
BACKEND_REPO="helios-demo-backend"
FRONTEND_REPO="helios-demo-frontend"
AWS_REGION="us-east-1"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

echo -e "${YELLOW}📋 Configuration:${NC}"
echo "Account ID: $ACCOUNT_ID"
echo "Region: $AWS_REGION"
echo "Backend: https://github.com/$GITHUB_USERNAME/$BACKEND_REPO"
echo "Frontend: https://github.com/$GITHUB_USERNAME/$FRONTEND_REPO"
echo

# Create IAM roles
echo -e "${BLUE}[STEP 1]${NC} Creating IAM roles..."

# App Runner trust policy
cat > apprunner-trust-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "build.apprunner.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Amplify trust policy
cat > amplify-trust-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "amplify.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Create roles (ignore errors if they exist)
aws iam create-role --role-name AppRunnerECRAccessRole --assume-role-policy-document file://apprunner-trust-policy.json 2>/dev/null || true
aws iam attach-role-policy --role-name AppRunnerECRAccessRole --policy-arn arn:aws:iam::aws:policy/service-role/AWSAppRunnerServicePolicyForECRAccess 2>/dev/null || true

aws iam create-role --role-name AmplifyServiceRole --assume-role-policy-document file://amplify-trust-policy.json 2>/dev/null || true
aws iam attach-role-policy --role-name AmplifyServiceRole --policy-arn arn:aws:iam::aws:policy/AdministratorAccess-Amplify 2>/dev/null || true

echo -e "${GREEN}✅ IAM roles configured${NC}"

# Create GitHub connection
echo -e "${BLUE}[STEP 2]${NC} Setting up GitHub connection..."

CONNECTION_ARN=$(aws apprunner create-connection \
  --connection-name "helios-demo-github-connection" \
  --provider-type GITHUB \
  --query 'Connection.ConnectionArn' \
  --output text 2>/dev/null || \
  aws apprunner list-connections \
  --query 'ConnectionSummaryList[?ConnectionName==`helios-demo-github-connection`].ConnectionArn' \
  --output text)

echo "Connection ARN: $CONNECTION_ARN"
echo -e "${YELLOW}⚠️  IMPORTANT: Complete GitHub authorization at:${NC}"
echo "https://console.aws.amazon.com/apprunner/home#/connections"
read -p "Press Enter after completing GitHub authorization..."

# Deploy backend
echo -e "${BLUE}[STEP 3]${NC} Deploying backend to App Runner..."

cat > apprunner-service.json << EOF
{
  "ServiceName": "helios-demo-backend",
  "SourceConfiguration": {
    "AuthenticationConfiguration": {
      "ConnectionArn": "$CONNECTION_ARN"
    },
    "AutoDeploymentsEnabled": true,
    "CodeRepository": {
      "RepositoryUrl": "https://github.com/$GITHUB_USERNAME/$BACKEND_REPO",
      "SourceCodeVersion": {
        "Type": "BRANCH",
        "Value": "master"
      },
      "CodeConfiguration": {
        "ConfigurationSource": "API",
        "CodeConfigurationValues": {
          "Runtime": "NODEJS_18",
          "BuildCommand": "npm install",
          "StartCommand": "npm start",
          "Port": "8080",
          "RuntimeEnvironmentVariables": {
            "NODE_ENV": "production",
            "PORT": "8080"
          }
        }
      }
    }
  },
  "InstanceConfiguration": {
    "CPU": "1 vCPU",
    "Memory": "2 GB"
  }
}
EOF

# Create or update service
SERVICE_ARN=$(aws apprunner create-service --cli-input-json file://apprunner-service.json --query 'Service.ServiceArn' --output text 2>/dev/null || \
  aws apprunner list-services --query 'ServiceSummaryList[?ServiceName==`helios-demo-backend`].ServiceArn' --output text)

echo "Waiting for App Runner service to be ready..."
aws apprunner wait service-running --service-arn $SERVICE_ARN

BACKEND_URL=$(aws apprunner describe-service --service-arn $SERVICE_ARN --query 'Service.ServiceUrl' --output text)
echo -e "${GREEN}✅ Backend deployed: https://$BACKEND_URL${NC}"

# Deploy frontend
echo -e "${BLUE}[STEP 4]${NC} Deploying frontend to Amplify..."

# Get GitHub token
GITHUB_TOKEN=$(gh auth token)

# Create Amplify app
APP_ID=$(aws amplify create-app \
  --name "helios-demo-frontend" \
  --repository "https://github.com/$GITHUB_USERNAME/$FRONTEND_REPO" \
  --access-token "$GITHUB_TOKEN" \
  --platform WEB \
  --iam-service-role-arn "arn:aws:iam::$ACCOUNT_ID:role/AmplifyServiceRole" \
  --environment-variables "REACT_APP_API_URL=https://$BACKEND_URL" \
  --query 'app.appId' \
  --output text 2>/dev/null || \
  aws amplify list-apps --query 'apps[?name==`helios-demo-frontend`].appId' --output text)

# Create branch
aws amplify create-branch --app-id "$APP_ID" --branch-name "master" --framework "React" --enable-auto-build 2>/dev/null || true

# Update environment variables
aws amplify update-app --app-id "$APP_ID" --environment-variables "REACT_APP_API_URL=https://$BACKEND_URL"

# Build spec for React
cat > amplify-build-spec.yml << EOF
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm install
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: build
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
EOF

aws amplify update-app --app-id "$APP_ID" --build-spec "$(cat amplify-build-spec.yml)"

# Start deployment
JOB_ID=$(aws amplify start-job --app-id "$APP_ID" --branch-name "master" --job-type RELEASE --query 'jobSummary.jobId' --output text)

echo "Waiting for Amplify deployment to complete..."
aws amplify wait job-complete --app-id "$APP_ID" --branch-name "master" --job-id "$JOB_ID"

FRONTEND_URL="https://master.$APP_ID.amplifyapp.com"
echo -e "${GREEN}✅ Frontend deployed: $FRONTEND_URL${NC}"

# Setup monitoring
echo -e "${BLUE}[STEP 5]${NC} Setting up monitoring..."

cat > dashboard-config.json << EOF
{
  "widgets": [
    {
      "type": "metric",
      "properties": {
        "metrics": [
          ["AWS/AppRunner", "RequestCount", "ServiceName", "helios-demo-backend"],
          [".", "ResponseTime", ".", "."],
          [".", "ActiveInstances", ".", "."]
        ],
        "period": 300,
        "stat": "Average",
        "region": "$AWS_REGION",
        "title": "Helios Backend Metrics"
      }
    }
  ]
}
EOF

aws cloudwatch put-dashboard \
  --dashboard-name "HeliosDemoMetrics" \
  --dashboard-body "$(cat dashboard-config.json)"

echo -e "${GREEN}✅ Monitoring dashboard created${NC}"

# Verification
echo -e "${BLUE}[STEP 6]${NC} Verifying deployment..."

echo "Testing backend health..."
curl -f "https://$BACKEND_URL/health" || echo "Backend health check failed"

echo "Testing frontend..."
curl -f "$FRONTEND_URL" || echo "Frontend check failed"

# Cleanup temporary files
rm -f apprunner-trust-policy.json amplify-trust-policy.json apprunner-service.json amplify-build-spec.yml dashboard-config.json

echo
echo -e "${GREEN}🎉 Deployment Complete!${NC}"
echo "=============================="
echo -e "${YELLOW}📱 Your Live Demo URLs:${NC}"
echo "Backend API:  https://$BACKEND_URL"
echo "Frontend App: $FRONTEND_URL"
echo
echo -e "${YELLOW}📊 Monitoring:${NC}"
echo "CloudWatch:   https://console.aws.amazon.com/cloudwatch/home#dashboards:name=HeliosDemoMetrics"
echo "App Runner:   https://console.aws.amazon.com/apprunner/home#/services"
echo "Amplify:      https://console.aws.amazon.com/amplify/home#/$APP_ID"
echo
echo -e "${GREEN}🚀 Ready for 24-hour showcase!${NC}"