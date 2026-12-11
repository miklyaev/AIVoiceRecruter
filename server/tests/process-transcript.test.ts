import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();
const chatMock = vi.fn();

vi.mock('../src/db', () => ({ query: (...args: any[]) => queryMock(...args) }));
vi.mock('../src/services/routerai', () => ({
  chatCompletions: (...args: any[]) => chatMock(...args),
  audioTranscriptions: vi.fn(),
  audioSpeech: vi.fn().mockRejectedValue(new Error('no tts')),
  getConfig: () => ({}),
}));

import { processTranscript } from '../src/services/interview';

function setupDb(questionCount: number, planned: number) {
  queryMock.mockImplementation(async (sql: string) => {
    if (sql.startsWith('SELECT * FROM interviews')) {
      return { rows: [{ id: 'i1', role: 'python-developer', status: 'in_progress', question_count: questionCount, planned_question_count: planned }] };
    }
    if (sql.startsWith('SELECT * FROM settings')) {
      return { rows: [{ encrypted_api_key: 'x', encryption_iv: 'x', encryption_tag: 'x', base_url: 'x' }] };
    }
    if (sql.startsWith('SELECT * FROM messages')) return { rows: [] };
    return { rows: [] };
  });
}

const insertedMessages = () => queryMock.mock.calls.filter(([sql]) => String(sql).startsWith('INSERT INTO messages'));

describe('processTranscript failure recovery', () => {
  beforeEach(() => {
    queryMock.mockReset();
    chatMock.mockReset();
  });

  it('does not persist the candidate answer when the LLM fails', async () => {
    setupDb(1, 7);
    chatMock.mockResolvedValue('not json');
    await expect(processTranscript('i1', 'answer')).rejects.toThrow();
    expect(insertedMessages()).toHaveLength(0);
  });

  it('does not persist the candidate answer when the final report fails', async () => {
    setupDb(7, 7);
    chatMock.mockResolvedValue('not json');
    await expect(processTranscript('i1', 'answer')).rejects.toThrow();
    expect(insertedMessages()).toHaveLength(0);
  });

  it('persists answer and next question after LLM success', async () => {
    setupDb(1, 7);
    chatMock.mockResolvedValue(JSON.stringify({
      type: 'question', questionNumber: 2, recruiterMessage: 'Q2',
      answerAssessment: { relevance: 7, depth: 7, clarity: 7, summary: 's' }, shouldFinish: false,
    }));
    const result = await processTranscript('i1', 'answer');
    expect(insertedMessages()).toHaveLength(2);
    expect(result.questionNumber).toBe(2);
  });
});
