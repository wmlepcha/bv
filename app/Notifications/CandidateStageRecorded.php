<?php

namespace App\Notifications;

use App\Enums\PipelineStage;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Support\PlacementUrls;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class CandidateStageRecorded extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly RecruiterProjectCandidate $candidate,
        public readonly PipelineStage $stage,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $name = $this->candidate->studentProfile->user->name;
        $project = $this->candidate->project;

        return [
            'title' => 'Placement update: '.$this->stage->label(),
            'body' => $name.' — '.$this->stage->label().' ('.$project->name.').',
            'url' => $notifiable instanceof User && $notifiable->isRecruitmentManager()
                ? url('/recruitment-manager/pipeline/'.$this->candidate->id)
                : PlacementUrls::project($notifiable, $project->id),
            'candidate_id' => $this->candidate->id,
            'stage' => $this->stage->value,
        ];
    }
}
