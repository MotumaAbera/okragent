# Quick Start Guide

## Installation

1. **Navigate to backend_python directory:**
   ```bash
   cd backend_python
   ```

2. **Create and activate virtual environment (recommended):**
   ```bash
   # Windows
   python -m venv venv
   venv\Scripts\activate
   
   # Linux/Mac
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Ensure your `.env` file is configured** (in the project root):
   ```env
   BACKEND_PORT=5004
   OPENAI_API_KEY=your_key_here
   QDRANT_URL=https://your-qdrant-url
   QDRANT_API_KEY=your_api_key
   QDRANT_COLLECTION=okr-ssot
   DATABASE_URL=your_postgres_url
   ```

## Running the Server

```bash
# Option 1: Using the startup script
python start.py

# Option 2: Using uvicorn directly
uvicorn app.main:app --host 0.0.0.0 --port 5004 --reload

# Option 3: Using Python module
python -m app.main
```

## Testing the Connection

1. **Health Check:**
   ```bash
   curl http://localhost:5004/health
   ```

2. **Test Qdrant Connection:**
   ```bash
   curl "http://localhost:5004/api/knowledge/test?collection=okragent"
   ```

3. **View API Documentation:**
   - Swagger UI: http://localhost:5004/docs
   - ReDoc: http://localhost:5004/redoc

## Troubleshooting

### Qdrant Connection Issues
- Verify `QDRANT_URL` and `QDRANT_API_KEY` are correct
- Check network connectivity to Qdrant server
- Ensure SSL certificate is valid (for HTTPS)

### Import Errors
- Make sure you're in the `backend_python` directory
- Activate your virtual environment
- Run `pip install -r requirements.txt` again

### Port Already in Use
- Change `BACKEND_PORT` in `.env` file
- Or stop the existing process on port 5004

## Next Steps

1. Test the Qdrant connection using the test endpoint
2. Try ingesting a knowledge document
3. Test OKR build and validation endpoints
4. Verify frontend can connect to the new backend

