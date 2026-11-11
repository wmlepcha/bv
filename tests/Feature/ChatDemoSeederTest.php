<?php

namespace Tests\Feature;

use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use App\Services\ChatService;
use Database\Seeders\ChatDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChatDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeds_conversations_with_unread_messages_once(): void
    {
        $teacher = User::factory()->teacher()->create();
        $batch = Batch::factory()->create(['name' => 'German B1 · Morning · Demo', 'teacher_id' => $teacher->id]);

        foreach (range(1, 3) as $ignored) {
            BatchEnrollment::factory()->create(['batch_id' => $batch->id, 'student_id' => User::factory()->student()->paid()->create()->id]);
        }

        $this->seed(ChatDemoSeeder::class);
        $messages = Message::query()->count();
        $this->seed(ChatDemoSeeder::class);

        $this->assertSame(3, Conversation::query()->count());
        $this->assertSame($messages, Message::query()->count());
        $this->assertGreaterThan(0, app(ChatService::class)->unreadCountForTeacher($teacher));
        $this->assertTrue(Message::query()->where('sender_id', $teacher->id)->exists());
    }
}
