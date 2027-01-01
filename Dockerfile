FROM public.ecr.aws/lambda/python:3.9

# Install required packages
RUN pip install torch torchvision Pillow requests numpy

# Copy function code
COPY zoe_inference.py ${LAMBDA_TASK_ROOT}

CMD ["zoe_inference.lambda_handler"]
