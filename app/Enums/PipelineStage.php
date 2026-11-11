<?php

namespace App\Enums;

/**
 * The placement pipeline after a recruiter has approved a candidate ("Shortlisted" itself is the approval, not a stage here).
 */
enum PipelineStage: string
{
    case InterviewScheduled = 'interview_scheduled';
    case InterviewDone = 'interview_done';
    case Selected = 'selected';
    case Rejected = 'rejected';
    case ContractReceived = 'contract_received';
    case VisaApplied = 'visa_applied';
    case VisaGranted = 'visa_granted';
    case Joined = 'joined';
    case Withdrawn = 'withdrawn';

    public function label(): string
    {
        return match ($this) {
            self::InterviewScheduled => 'Interview scheduled',
            self::InterviewDone => 'Interview done',
            self::Selected => 'Selected',
            self::Rejected => 'Rejected',
            self::ContractReceived => 'Contract received',
            self::VisaApplied => 'Visa applied',
            self::VisaGranted => 'Visa granted',
            self::Joined => 'Joined',
            self::Withdrawn => 'Withdrawn',
        };
    }

    /**
     * Position in the pipeline. Selected and Rejected share a position because they are alternatives.
     */
    public function order(): int
    {
        return match ($this) {
            self::InterviewScheduled => 1,
            self::InterviewDone => 2,
            self::Selected, self::Rejected => 3,
            self::ContractReceived => 4,
            self::VisaApplied => 5,
            self::VisaGranted => 6,
            self::Joined => 7,
            self::Withdrawn => 8,
        };
    }

    /**
     * A candidate who is rejected or has withdrawn cannot move forward.
     */
    public function isEndOfJourney(): bool
    {
        return $this === self::Rejected || $this === self::Withdrawn;
    }

    /**
     * Stages that only make sense once the candidate has been selected.
     */
    public function requiresSelection(): bool
    {
        return in_array($this, [self::ContractReceived, self::VisaApplied, self::VisaGranted, self::Joined], true);
    }

    /**
     * The stage recorded earlier that this one builds on, if any.
     */
    public function requiredPrevious(): ?self
    {
        return match ($this) {
            self::VisaGranted => self::VisaApplied,
            default => null,
        };
    }

    /**
     * Stages that carry an interview result.
     */
    public function hasOutcome(): bool
    {
        return $this === self::InterviewDone;
    }

    /**
     * @return list<string>
     */
    public static function outcomes(): array
    {
        return ['passed', 'failed', 'pending'];
    }

    /**
     * @return list<array{value: string, label: string, has_outcome: bool}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $stage): array => ['value' => $stage->value, 'label' => $stage->label(), 'has_outcome' => $stage->hasOutcome()],
            self::cases(),
        );
    }
}
