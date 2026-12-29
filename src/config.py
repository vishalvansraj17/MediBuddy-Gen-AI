"""Settings shared by app.py and store_index.py so they cannot drift apart."""
import os

from dotenv import load_dotenv

load_dotenv()

INDEX_NAME = "medibuddy-bot-v2"
EMBEDDING_MODEL = "llama-text-embed-v2"  # hosted by Pinecone
EMBEDDING_DIMENSION = 1024
CHAT_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
