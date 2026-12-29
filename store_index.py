import os
import time

from pinecone import Pinecone, ServerlessSpec
from langchain_pinecone import PineconeEmbeddings, PineconeVectorStore

from src.config import INDEX_NAME, EMBEDDING_MODEL, EMBEDDING_DIMENSION
from src.helper import load_pdf_file, filter_to_minimal_docs, text_split

BATCH_SIZE = 96


def main():
    if not os.getenv("PINECONE_API_KEY"):
        raise ValueError("Missing PINECONE_API_KEY. Please check your .env file.")

    chunks = text_split(filter_to_minimal_docs(load_pdf_file(data="data/")))

    pc = Pinecone()
    if not pc.has_index(INDEX_NAME):
        print(f"Creating Pinecone index: {INDEX_NAME}")
        pc.create_index(
            name=INDEX_NAME,
            dimension=EMBEDDING_DIMENSION,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )

    store = PineconeVectorStore(
        index_name=INDEX_NAME,
        embedding=PineconeEmbeddings(model=EMBEDDING_MODEL),
    )

    for start in range(0, len(chunks), BATCH_SIZE):
        batch = chunks[start:start + BATCH_SIZE]
        # Fixed IDs: running the script again overwrites instead of duplicating.
        ids = [f"chunk-{i}" for i in range(start, start + len(batch))]
        for attempt in range(8):
            try:
                store.add_documents(batch, ids=ids)
                break
            except Exception as e:
                if attempt == 7:
                    raise
                wait = min(60, 5 * 2 ** attempt)
                print(f"Retrying in {wait}s: {e}")
                time.sleep(wait)
        print(f"Indexed {start + len(batch)}/{len(chunks)}")

    print(f"Done. Index '{INDEX_NAME}' is ready.")


if __name__ == "__main__":
    main()
