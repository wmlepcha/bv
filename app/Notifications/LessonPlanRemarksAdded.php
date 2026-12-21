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
 * Sent to a trainer when the training manager leaves remarks on their lesson plan.
 */
class LessonPlanRemarksAdded extends Notification implements ShouldQueue
{
    use BuildsWhatsAppBodyFromArray;
    use Queueable;

    public function __construct(public readonly Batch $batch) {}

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
            ->subject('New remarks on your lesson plan')
            ->line($this->body())
            ->action('View remarks', $this->url());
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => 'New remarks on your lesson plan',
            'body' => $this->body(),
            'url' => $this->url(),
            'batch_id' => $this->batch->id,
        ];
    }

    private function body(): string
    {
        return 'The training manager left remarks on your lesson plan for '.$this->batch->name.'.';
    }

    private function url(): string
    {
        return url('/teacher/lesson-plan?batch='.$this->batch->id);
    }
}
