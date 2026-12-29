import { usePage } from '@inertiajs/react';
import { MaterialFileCard } from '@app/components/material-file-card';
import { MaterialFolderCard } from '@app/components/material-folder-card';
import { PrivateSeoHead } from '@shared/components/seo-head';

type MaterialFolder = {
    id: number;
    name: string;
    type: string;
};

type MaterialFile = {
    id: number;
    name: string;
    extension: string;
    kind?: 'file' | 'youtube' | 'youtube_playlist' | 'link';
    url?: string | null;
    embed_url?: string | null;
    playlist_items?: Array<{ video_id: string; title: string }> | null;
    folder_name: string | null;
    created_at: string | null;
    type: string;
};

type Props = {
    materials: {
        folders: MaterialFolder[];
        files: MaterialFile[];
    };
};

export default function TeacherMaterialsIndex({ materials }: Props) {
    const { flash } = usePage().props as {
        flash?: { success?: string; error?: string };
    };

    const isEmpty =
        materials.folders.length === 0 && materials.files.length === 0;

    return (
        <>
            <PrivateSeoHead title="My Materials" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        My Materials
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Materials for your batches. Anything the training
                        manager adds appears here straight away.
                    </p>
                    {flash?.success && (
                        <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                            {flash.success}
                        </p>
                    )}
                </div>

                {isEmpty ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No materials for your batches yet.
                    </div>
                ) : (
                    <div className="space-y-8">
                        {materials.folders.length > 0 && (
                            <section className="space-y-3">
                                <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Folders
                                </h2>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                                    {materials.folders.map((folder) => (
                                        <MaterialFolderCard
                                            key={`folder-${folder.id}`}
                                            name={folder.name}
                                            href={`/teacher/materials/folders/${folder.id}`}
                                            itemLabel="Folder"
                                            compact
                                            colorIndex={folder.id}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}

                        {materials.files.length > 0 && (
                            <section className="space-y-3">
                                <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Files &amp; links
                                </h2>
                                <div className="rounded-2xl border border-border/60 bg-muted/20 p-2 sm:p-3">
                                    {materials.files.map((file) => (
                                        <MaterialFileCard
                                            key={`file-${file.id}`}
                                            name={file.name}
                                            extension={file.extension}
                                            kind={file.kind ?? 'file'}
                                            url={file.url}
                                            embedUrl={file.embed_url}
                                            playlistItems={file.playlist_items}
                                            playlistItemsUrl={
                                                (file.kind ?? 'file') ===
                                                'youtube_playlist'
                                                    ? `/teacher/materials/files/${file.id}/playlist-items`
                                                    : null
                                            }
                                            uploadedAt={file.created_at}
                                            categoryLabel={
                                                file.folder_name ?? undefined
                                            }
                                            downloadHref={
                                                (file.kind ?? 'file') === 'file'
                                                    ? `/teacher/materials/files/${file.id}/download`
                                                    : null
                                            }
                                        />
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}

TeacherMaterialsIndex.layout = {
    breadcrumbs: [
        {
            title: 'My Materials',
            href: '/teacher/materials',
        },
    ],
};
