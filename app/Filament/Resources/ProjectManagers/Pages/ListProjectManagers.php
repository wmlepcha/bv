<?php

namespace App\Filament\Resources\ProjectManagers\Pages;

use App\Filament\Resources\ProjectManagers\ProjectManagerResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;

class ListProjectManagers extends ListRecords
{
    protected static string $resource = ProjectManagerResource::class;

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make(),
        ];
    }
}
