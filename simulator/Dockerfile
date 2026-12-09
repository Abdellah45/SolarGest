FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY simulator.py .
# No CMD: the arguments come from the command line (see docker-compose.yml and README).
ENTRYPOINT ["python", "simulator.py"]
