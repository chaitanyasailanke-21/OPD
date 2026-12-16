import { requireSupabase } from '../lib/supabase';

export type ContactTopic = 'General enquiry' | 'Grievance' | 'Feedback' | 'Technical issue';

export async function submitContactMessage(input: { name: string; topic: ContactTopic; message: string; honeypot?: string }) {
  const client = requireSupabase();
  const { error } = await client.from('contact_messages').insert({
    name: input.name.trim().slice(0, 80),
    topic: input.topic,
    message: input.message.trim().slice(0, 1000),
    website: input.honeypot ?? '',
  });
  if (error) throw error;
}
