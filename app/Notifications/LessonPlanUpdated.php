<?php

namespace App\Notifications;

use App\Models\Batch;
use App\Notifications\Concerns\BuildsWhatsAppBodyFromArray;
use App\Support\StudentNotificationChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to training managers when a trainer changes a batch's lesson plan.
 */
class LessonPlanUpdated extends Notification implements ShouldQueue
{
    use BuildsWhatsAppBodyFromArray;
    use Queueable;

    public function __construct(
        public readonly Batch $batch,
        public readonly string $trainerName,
    ) {}

    /**
     * @return list<string|class-string>
     */
    public function via(object $notifiable): array
    {
        return StudentNotificationChannels::for($notifiable);
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Lesson plan updated')
            ->line($this->body())
            ->action('Review lesson plan', $this->url());
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => 'Lesson plan updated',
            'body' => $this->body(),
            'url' => $this->url(),
            'batch_id' => $this->batch->id,
        ];
    }

    private function body(): string
    {
        return $this->trainerName.' updated the lesson plan for '.$this->batch->name.'.';
    }

    private function url(): string
    {
        return url('/training-manager/lesson-plan?batch='.$this->batch->id);
    }
}
