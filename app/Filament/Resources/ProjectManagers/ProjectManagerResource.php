<?php

namespace App\Filament\Resources\ProjectManagers;

use App\Enums\UserRole;
use App\Filament\Concerns\AdminOnly;
use App\Filament\Resources\ProjectManagers\Pages\CreateProjectManager;
use App\Filament\Resources\ProjectManagers\Pages\EditProjectManager;
use App\Filament\Resources\ProjectManagers\Pages\ListProjectManagers;
use App\Filament\Resources\Users\Schemas\IdentityUserForm;
use App\Filament\Resources\Users\Tables\IdentityUsersTable;
use App\Models\User;
use BackedEnum;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use UnitEnum;

class ProjectManagerResource extends Resource
{
    use AdminOnly;

    protected static ?string $model = User::class;

    protected static ?string $slug = 'project-managers';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedUserGroup;

    protected static string|UnitEnum|null $navigationGroup = 'Accounts';

    protected static ?string $navigationLabel = 'Project Managers';

    protected static ?string $modelLabel = 'Project Manager';

    protected static ?string $pluralModelLabel = 'Project Managers';

    protected static ?int $navigationSort = 8;

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->where('role', UserRole::ProjectManager);
    }

    public static function form(Schema $schema): Schema
    {
        return IdentityUserForm::configure($schema);
    }

    public static function table(Table $table): Table
    {
        return IdentityUsersTable::configure($table);
    }

    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListProjectManagers::route('/'),
            'create' => CreateProjectManager::route('/create'),
            'edit' => EditProjectManager::route('/{record}/edit'),
        ];
    }
}
