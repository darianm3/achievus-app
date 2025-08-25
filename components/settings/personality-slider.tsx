'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

const personalityDescriptions = {
  1: { name: 'Gentle', description: 'Extremely supportive and encouraging' },
  2: { name: 'Very Supportive', description: 'Understanding and compassionate' },
  3: { name: 'Supportive', description: 'Gentle nudges with kindness' },
  4: { name: 'Balanced-Soft', description: 'Mix of support and accountability' },
  5: { name: 'Balanced', description: 'Direct feedback with empathy' },
  6: { name: 'Firm', description: 'Constructive criticism and challenges' },
  7: { name: 'Tough Love', description: 'Direct and challenging approach' },
  8: { name: 'Very Direct', description: 'No-nonsense, straight talk' },
  9: { name: 'Extremely Direct', description: 'Blunt truth, no sugar-coating' },
  10: { name: 'Savage', description: 'Brutally honest, maximum accountability' }
};

export function PersonalitySlider() {
  const [personalityLevel, setPersonalityLevel] = useState(5);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    loadPersonalityLevel();
  }, []);

  const loadPersonalityLevel = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('users')
      .select('personality_level')
      .eq('id', user.id)
      .single();

    if (data && !error) {
      setPersonalityLevel(data.personality_level || 5);
    }
  };

  const savePersonalityLevel = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('users')
      .update({ personality_level: personalityLevel })
      .eq('id', user.id);

    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
    setLoading(false);
  };

  const currentPersonality = personalityDescriptions[personalityLevel as keyof typeof personalityDescriptions];

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold mb-2">Coach Personality</h3>
          <p className="text-sm text-muted-foreground">
            Adjust how direct your accountability coach should be with you
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label htmlFor="personality">Level {personalityLevel}: {currentPersonality.name}</Label>
            {saved && (
              <span className="text-sm text-green-600">Saved!</span>
            )}
          </div>
          
          <input
            id="personality"
            type="range"
            min="1"
            max="10"
            value={personalityLevel}
            onChange={(e) => setPersonalityLevel(Number(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, #10b981 0%, #10b981 ${(personalityLevel - 1) * 11.11}%, #e5e7eb ${(personalityLevel - 1) * 11.11}%, #e5e7eb 100%)`
            }}
          />
          
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Gentle</span>
            <span>Balanced</span>
            <span>Savage</span>
          </div>
        </div>

        <div className="bg-muted rounded-lg p-3">
          <p className="text-sm">{currentPersonality.description}</p>
        </div>

        <Button 
          onClick={savePersonalityLevel} 
          disabled={loading}
          className="w-full"
        >
          {loading ? 'Saving...' : 'Save Preference'}
        </Button>
      </div>
    </Card>
  );
}