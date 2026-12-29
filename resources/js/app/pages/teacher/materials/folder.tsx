import { Link, usePage } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import { MaterialFileCard } from '@app/components/material-file-card';
import { MaterialFolderCard } from '@app/components/material-folder-card';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Props = {
    folder: {
        id: number;
        name: string;
        parent_id: number | null;
    };
    breadcrumbs: Array<{ id: number; name: string }>;
    folders: Array<{
        id: number;
        name: string;
        type: string;
    }>;
    files: Array<{
        id: number;
        name: string;
        extension: string;
        kind?: 'file' | 'youtube' | 'youtube_playlist' | 'link';
        url?: string | null;
        embed_url?: string | null;
        playlist_items?: Array<{ video_id: string; title: string }> | null;
        created_at: string | null;
        type: string;
    }>;
};

export default function TeacherMaterialFolder({
    folder,
    breadcrumbs,
    folders,
    files,
}: Props) {
    const { flash } = usePage().props as {
        flash?: { success?: string; error?: string };
    };

    const backHref =
        folder.parent_id !== null
            ? `/teacher/materials/folders/${folder.parent_id}`
            : '/teacher/materials';

    return (
        <>
            <PrivateSeoHead title={folder.name} />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <Link
                        href={backHref}
                        className="-ml-1 inline-flex items-center text-sm font-medium text-primary"
                    >
                        <ChevronLeft className="size-5" />
                        {breadcrumbs.length > 1
                            ? breadcrumbs[breadcrumbs.length - 2].name
                            : 'My Materials'}
                    </Link>
                    <div className="mt-1 flex items-start justify-between gap-3">
                        <h1 className="text-2xl leading-tight font-semibold tracking-tight">
                            {folder.name}
                        </h1>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {[
                            folders.length > 0 &&
                                `${folders.length} ${folders.length === 1 ? 'folder' : 'folders'}`,
                            files.length > 0 &&
                                `${files.length} ${files.length === 1 ? 'item' : 'items'}`,
                        ]
                            .filter(Boolean)
                            .join(' · ') || 'Empty'}
                    </p>
                    {flash?.success && (
                        <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                            {flash.success}
                        </p>
                    )}
                </div>

                {folders.length === 0 && files.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        This folder is empty.
                    </div>
                ) : (
                    <div className="space-y-8">
                        {folders.length > 0 && (
                            <section className="space-y-3">
                                <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Folders
                                </h2>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                                    {folders.map((child) => (
                                        <MaterialFolderCard
                                            key={`folder-${child.id}`}
                                            name={child.name}
                                            href={`/teacher/materials/folders/${child.id}`}
                                            itemLabel="Folder"
                                            compact
                                            colorIndex={child.id}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}

                        {files.length > 0 && (
                            <section className="space-y-3">
                                <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Files &amp; links
                                </h2>
                                <div className="rounded-2xl border border-border/60 bg-muted/20 p-2 sm:p-3">
                                    {files.map((file) => (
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

TeacherMaterialFolder.layout = (props: Props) => ({
    breadcrumbs: [
        {
            title: 'My Materials',
            href: '/teacher/materials',
        },
        ...props.breadcrumbs.map((crumb) => ({
            title: crumb.name,
            href: `/teacher/materials/folders/${crumb.id}`,
        })),
    ],
});
