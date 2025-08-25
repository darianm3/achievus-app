import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { milestone_text, category } = await request.json();

    if (!milestone_text) {
      return NextResponse.json({ error: 'Milestone text is required' }, { status: 400 });
    }

    // Generate AI suggestions
    const prompt = `Given this long-term milestone: "${milestone_text}"
    ${category ? `Category: ${category}` : ''}
    
    Generate 4 specific, actionable goals to help achieve this milestone:
    - 2 weekly goals (things to do every week)
    - 2 monthly goals (things to do every month)
    
    Each goal should be:
    - Specific and measurable
    - Directly contributing to the milestone
    - Realistic and achievable
    - Action-oriented (start with a verb)
    
    Return as JSON array with format:
    [
      { "text": "goal text", "frequency": "weekly" or "monthly", "rationale": "brief explanation" }
    ]`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a goal-setting expert helping users break down long-term milestones into actionable goals. Be specific and practical.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
      max_tokens: 500,
    });

    const aiSuggestions = JSON.parse(completion.choices[0].message.content || '{"goals": []}').goals || [];

    // Static suggestions based on category
    const staticSuggestions: Record<string, { text: string; frequency: string; isStatic: boolean }[]> = {
      fitness: [
        { text: 'Complete strength training workout', frequency: 'weekly', isStatic: true },
        { text: 'Track body measurements and progress photos', frequency: 'monthly', isStatic: true },
      ],
      productivity: [
        { text: 'Review and plan weekly priorities', frequency: 'weekly', isStatic: true },
        { text: 'Conduct monthly productivity audit', frequency: 'monthly', isStatic: true },
      ],
      health: [
        { text: 'Meal prep for the week', frequency: 'weekly', isStatic: true },
        { text: 'Schedule health checkups and appointments', frequency: 'monthly', isStatic: true },
      ],
      finance: [
        { text: 'Review weekly spending and adjust budget', frequency: 'weekly', isStatic: true },
        { text: 'Review investment portfolio and savings goals', frequency: 'monthly', isStatic: true },
      ],
    };

    // Combine AI and static suggestions
    const allSuggestions = [
      ...aiSuggestions.map((s: any) => ({ ...s, isAI: true })),
      ...(staticSuggestions[category || ''] || [])
    ];

    return NextResponse.json({ suggestions: allSuggestions });
  } catch (error) {
    console.error('Error generating goal suggestions:', error);
    return NextResponse.json(
      { error: 'Failed to generate suggestions' },
      { status: 500 }
    );
  }
}