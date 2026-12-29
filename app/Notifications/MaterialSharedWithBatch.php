<?php

namespace App\Notifications;

use App\Models\User;
use App\Notifications\Concerns\BuildsWhatsAppBodyFromArray;
use App\Support\StudentNotificationChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class MaterialSharedWithBatch extends Notification implements ShouldQueue
{
    use BuildsWhatsAppBodyFromArray;
    use Queueable;

    public function __construct(
        public readonly string $materialTitle,
        public readonly string $batchName,
        public readonly string $materialType = 'material',
        public readonly bool $added = false,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return StudentNotificationChannels::for($notifiable);
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('New training material available')
            ->greeting('Hello'.(filled($notifiable->name ?? null) ? ', '.$notifiable->name : '').'!')
            ->line($this->summary())
            ->action('Open materials', url($this->path($notifiable)))
            ->line('Sign in to view or download it in the app.');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => 'New material available',
            'body' => $this->summary(),
            'url' => $this->path($notifiable),
            'material_title' => $this->materialTitle,
            'batch_name' => $this->batchName,
        ];
    }

    private function summary(): string
    {
        return $this->added
            ? 'New material was added to “'.$this->materialTitle.'” for your batch ('.$this->batchName.').'
            : 'New '.$this->materialType.' “'.$this->materialTitle.'” was shared with your batch ('.$this->batchName.').';
    }

    private function path(object $notifiable): string
    {
        return $notifiable instanceof User && $notifiable->isTeacher() ? '/teacher/materials' : '/student/study-bank';
    }
}
