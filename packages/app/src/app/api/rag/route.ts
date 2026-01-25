import { NextRequest, NextResponse } from 'next/server';

interface SearchRequest {
  embedding: string;
  limit?: number;
  threshold?: number;
  schema?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: SearchRequest = await request.json();
    const { embedding, limit = 5, threshold = 0.5, schema = 'intelligence' } = body;

    const databaseUrl = process.env.RAG_DATABASE_URL || process.env.NEXT_PUBLIC_RAG_DATABASE_URL;
    
    if (!databaseUrl) {
      console.log('[api/rag] No RAG_DATABASE_URL configured');
      return NextResponse.json({ context: '', chunks: [] });
    }

    console.log('[api/rag] Searching for similar chunks with threshold:', threshold, 'limit:', limit);

    // Dynamic import to avoid bundling pg in client
    const { Pool } = await import('pg');
    const pool = new Pool({ connectionString: databaseUrl });

    try {
      const result = await pool.query(
        `SELECT 
          c.id,
          c.content,
          (1 - (c.embedding <=> $1::vector)) as similarity
        FROM ${schema}.chunks c
        WHERE c.embedding IS NOT NULL
          AND 1 - (c.embedding <=> $1::vector) > $2
        ORDER BY c.embedding <=> $1::vector
        LIMIT $3`,
        [embedding, threshold, limit]
      );

      const chunks = result.rows;
      const context = chunks.map((c: { content: string }) => c.content).join('\n\n---\n\n');

      console.log(`[api/rag] Found ${chunks.length} relevant chunks`);

      return NextResponse.json({
        context,
        chunks: chunks.map((c: { id: number; content: string; similarity: number }) => ({
          id: c.id,
          content: c.content,
          similarity: c.similarity,
        })),
      });
    } finally {
      await pool.end();
    }
  } catch (error) {
    console.error('[api/rag] Search error:', error);
    return NextResponse.json(
      { error: 'Failed to search for context', context: '' },
      { status: 500 }
    );
  }
}
