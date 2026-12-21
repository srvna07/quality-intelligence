FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /gateway
COPY apps/llm-gateway/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
  && useradd --system --uid 10001 gateway
COPY apps/llm-gateway/config.yaml ./
USER gateway
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --retries=10 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:4000/health/liveliness').status == 200 else 1)"
CMD ["litellm", "--config", "/gateway/config.yaml", "--host", "0.0.0.0", "--port", "4000"]
