<?php

namespace Tests\Feature\Mis;

use App\Models\User;
use App\Support\PortalLoginUrl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MisHostTest extends TestCase
{
    use RefreshDatabase;

    private function mis(string $path = '/'): string
    {
        return 'https://'.config('mis.domain').$path;
    }

    public function test_mis_host_shows_its_own_login_page(): void
    {
        $this->get($this->mis('/'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('auth/project-manager-login')->where('canResetPassword', true));
    }

    public function test_main_site_home_is_unchanged(): void
    {
        $this->get('https://bilingualvitae.test/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('marketing/home'));
    }

    public function test_only_mis_and_sign_in_routes_exist_on_the_mis_host(): void
    {
        foreach (['/about', '/services', '/student/register', '/login', '/bv-admin/login', '/training-manager', '/bv-rm-login', '/sitemap.xml'] as $path) {
            $this->get($this->mis($path))->assertNotFound();
        }

        $this->get($this->mis('/forgot-password'))->assertOk();
    }

    public function test_mis_robots_blocks_search_engines(): void
    {
        $this->get($this->mis('/robots.txt'))
            ->assertOk()
            ->assertSee('Disallow: /', false);
    }

    public function test_project_manager_signs_in_and_lands_on_the_mis_dashboard(): void
    {
        $user = User::factory()->projectManager()->create();

        $this->post($this->mis('/login'), ['email' => $user->email, 'password' => 'password', 'portal' => 'project_manager'])
            ->assertRedirect(route('mis.dashboard'));

        $this->assertAuthenticatedAs($user);

        $this->get($this->mis('/dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('app/project-manager/dashboard'));
    }

    public function test_project_manager_is_refused_on_every_other_portal(): void
    {
        $user = User::factory()->projectManager()->create();

        foreach (['student', 'staff', 'teacher', 'training_manager', 'recruitment_manager'] as $portal) {
            $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password', 'portal' => $portal])
                ->assertSessionHasErrors('email');
            $this->assertGuest();
        }
    }

    public function test_other_roles_cannot_use_the_mis_portal(): void
    {
        foreach ([User::factory()->recruiter()->create(), User::factory()->admin()->create(), User::factory()->teacher()->create(), User::factory()->student()->create(), User::factory()->trainingManager()->create(), User::factory()->recruitmentManager()->create()] as $user) {
            $this->post($this->mis('/login'), ['email' => $user->email, 'password' => 'password', 'portal' => 'project_manager'])
                ->assertSessionHasErrors('email');
            $this->assertGuest();
        }
    }

    public function test_guests_and_other_roles_cannot_open_the_mis_dashboard(): void
    {
        $this->get($this->mis('/dashboard'))->assertRedirect(route('mis.login'));

        $this->actingAs(User::factory()->recruitmentManager()->create())
            ->get($this->mis('/dashboard'))
            ->assertForbidden();
    }

    public function test_signed_in_visitors_to_the_mis_login_are_routed_correctly(): void
    {
        $this->actingAs(User::factory()->projectManager()->create())
            ->get($this->mis('/'))
            ->assertRedirect(route('mis.dashboard'));

        $this->actingAs(User::factory()->recruiter()->create())
            ->get($this->mis('/'))
            ->assertForbidden();
    }

    public function test_project_manager_is_sent_to_mis_from_the_main_dashboard_and_login_links(): void
    {
        $user = User::factory()->projectManager()->create();

        $this->actingAs($user)->get('https://bilingualvitae.test/dashboard')->assertRedirect(route('mis.dashboard'));

        $this->assertSame(route('mis.login'), PortalLoginUrl::forUser($user));
    }
}
