<?php

namespace Database\Seeders;

use App\Models\Batch;
use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Database\Seeder;

/**
 * Demo conversations between the demo batch's trainer and its students, with replies and a few unread
 * messages, so the Messages screens have something to show. Skips any conversation that already has messages.
 *
 * Run: php artisan db:seed --class=ChatDemoSeeder
 */
class ChatDemoSeeder extends Seeder
{
    private const BATCH_NAME = 'German B1 · Morning · Demo';

    /**
     * Per student, oldest first: [who sends (student|teacher), message, minutes ago, read].
     *
     * @var list<list<array{0: string, 1: string, 2: int, 3: bool}>>
     */
    private const THREADS = [
        [
            ['student', 'Guten Morgen! Could you check my Schreiben homework when you have time?', 2880, true],
            ['teacher', 'Good morning! Yes, I will grade it tonight. You are doing well with the Perfekt tense.', 2800, true],
            ['student', 'Thank you! I still mix up haben and sein with some verbs.', 2750, true],
            ['teacher', 'That is normal at B1. Verbs of movement take sein: ich bin gegangen, ich bin gefahren.', 2700, true],
            ['student', 'Ah, that helps a lot. Danke schön!', 120, false],
        ],
        [
            ['student', 'Sir, I will miss tomorrow\'s class because of a family function.', 1500, true],
            ['teacher', 'Please apply for leave in the Attendance section so it is not counted against you. I will share the notes after class.', 1440, true],
            ['student', 'Done, I have applied. Will there be a recording?', 1380, true],
        ],
        [
            ['student', 'Is the speaking test next week at the same time as class?', 300, false],
            ['student', 'Also, should we prepare the topic Mein Alltag?', 295, false],
        ],
        [
            ['teacher', 'Reminder: please submit Demo 4 by Friday.', 4300, true],
            ['student', 'Yes sir, I will submit it tomorrow.', 4200, true],
            ['teacher', 'Great. Let me know if the audio does not play on your phone.', 4150, true],
        ],
    ];

    public function run(): void
    {
        $batch = Batch::query()->where('name', self::BATCH_NAME)->firstOrFail();
        $students = $batch->enrollments()->with('student')->get()->pluck('student')->take(count(self::THREADS))->values();

        foreach ($students as $index => $student) {
            $conversation = Conversation::query()->firstOrCreate([
                'student_id' => $student->id,
                'teacher_id' => $batch->teacher_id,
            ]);

            if ($conversation->messages()->exists()) {
                continue;
            }

            foreach (self::THREADS[$index] as [$sender, $body, $minutesAgo, $read]) {
                $sentAt = now()->subMinutes($minutesAgo);

                $message = new Message([
                    'conversation_id' => $conversation->id,
                    'sender_id' => $sender === 'teacher' ? $batch->teacher_id : $student->id,
                    'body' => $body,
                    'read_at' => $read ? $sentAt->addMinutes(5) : null,
                ]);
                $message->created_at = $sentAt;
                $message->updated_at = $sentAt;
                $message->save();
            }

            $conversation->update(['last_message_at' => now()->subMinutes(self::THREADS[$index][count(self::THREADS[$index]) - 1][2])]);
        }
    }
}
