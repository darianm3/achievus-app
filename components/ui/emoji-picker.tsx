'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Smile } from 'lucide-react';

interface EmojiPickerProps {
  value?: string;
  onChange: (emoji: string) => void;
  placeholder?: string;
}

const EMOJI_CATEGORIES = {
  'Activities': ['🏃', '🚴', '🏊', '🧘', '🏋️', '⚽', '🏀', '🎾', '🥊', '🎯', '🎪', '🎨', '🎭', '🎪', '🎮'],
  'Food & Drink': ['🥗', '🍎', '🥤', '💧', '☕', '🍺', '🍷', '🍔', '🍕', '🍣', '🥘', '🍲', '🥙', '🍱', '🍿'],
  'Wellness': ['😴', '🧠', '💆', '🛀', '💊', '🩺', '❤️', '💪', '🦴', '🦷', '👁️', '🩹', '🌡️', '🧬', '🔬'],
  'Work & Study': ['💻', '📚', '✍️', '📝', '📊', '📈', '💼', '🎯', '⏰', '📅', '📌', '📎', '🔍', '💡', '🎓'],
  'Emotions': ['😊', '😎', '🤔', '😔', '😡', '😴', '🤯', '😌', '🥳', '😇', '🤗', '😐', '😬', '🙃', '😅'],
  'Nature': ['🌱', '🌿', '🌳', '🌸', '🌺', '🌻', '🌙', '☀️', '⭐', '🌈', '⛈️', '❄️', '🔥', '💨', '🌊'],
  'Objects': ['📱', '⌚', '🎧', '📷', '🎸', '🎹', '🎨', '🖌️', '✂️', '📐', '🔧', '🔨', '⚙️', '🗝️', '🚗'],
  'Symbols': ['✅', '❌', '⭕', '🔴', '🟢', '🔵', '🟡', '🟣', '⬆️', '⬇️', '➡️', '⏰', '⏱️', '🔄', '✨']
};

export function EmojiPicker({ value, onChange, placeholder = 'Select icon' }: EmojiPickerProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(Object.keys(EMOJI_CATEGORIES)[0]);

  const filteredEmojis = search
    ? Object.values(EMOJI_CATEGORIES).flat().filter(emoji => 
        emoji.toLowerCase().includes(search.toLowerCase())
      )
    : EMOJI_CATEGORIES[selectedCategory as keyof typeof EMOJI_CATEGORIES] || [];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-start"
          type="button"
        >
          {value ? (
            <span className="text-2xl mr-2">{value}</span>
          ) : (
            <Smile className="h-4 w-4 mr-2" />
          )}
          <span className="text-sm">{value || placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <div className="p-2 border-b">
          <Input
            placeholder="Search emojis..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8"
          />
        </div>
        
        {!search && (
          <div className="flex flex-wrap gap-1 p-2 border-b">
            {Object.keys(EMOJI_CATEGORIES).map(category => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  selectedCategory === category
                    ? 'bg-blue-100 text-blue-700'
                    : 'hover:bg-gray-100'
                }`}
                type="button"
              >
                {category}
              </button>
            ))}
          </div>
        )}
        
        <div className="grid grid-cols-8 gap-1 p-2 max-h-[200px] overflow-y-auto">
          {filteredEmojis.map((emoji, index) => (
            <button
              key={`${emoji}-${index}`}
              onClick={() => onChange(emoji)}
              className="h-8 w-8 flex items-center justify-center text-lg hover:bg-gray-100 rounded transition-colors"
              type="button"
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}