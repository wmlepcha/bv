<?php

namespace App\Filament\Resources\ProjectManagers\Pages;

use App\Enums\UserRole;
use App\Filament\Resources\ProjectManagers\ProjectManagerResource;
use App\Filament\Resources\Users\Concerns\HandlesUserMutation;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;

class CreateProjectManager extends CreateRecord
{
    use HandlesUserMutation;

    protected static string $resource = ProjectManagerResource::class;

    /**
     * @param  array<string, mixed>  $data
     */
    protected function handleRecordCreation(array $data): Model
    {
        return $this->createUserWithRole($data, UserRole::ProjectManager);
    }
}
