import unittest
from pathlib import Path

_PARENTS = Path(__file__).resolve().parents
PROJECT_ROOT = _PARENTS[2] if len(_PARENTS) > 2 else None


class FrontendAndDocsTests(unittest.TestCase):
    def _require_repo_root(self) -> Path:
        if PROJECT_ROOT is None or not (PROJECT_ROOT / "README.md").exists():
            self.skipTest("Repository root files are not mounted inside the container")
        return PROJECT_ROOT

    def test_rtl_logical_classes_used(self):
        root = self._require_repo_root()
        comment_item = (root / "frontend/src/components/discussion/CommentItem.tsx").read_text()
        self.assertNotIn("ml-4", comment_item)
        self.assertNotIn("border-l-2", comment_item)
        self.assertIn("ms-4", comment_item)
        self.assertIn("border-s-2", comment_item)

        password_input = (root / "frontend/src/components/ui/PasswordInput.tsx").read_text()
        self.assertNotIn("pr-10", password_input)
        self.assertNotIn("right-0", password_input)
        self.assertIn("pe-10", password_input)
        self.assertIn("end-0", password_input)

        discussion = (root / "frontend/src/components/discussion/DiscussionSection.tsx").read_text()
        self.assertNotIn("right-0", discussion)
        self.assertNotIn("text-left", discussion)
        self.assertIn("end-0", discussion)
        self.assertIn("text-start", discussion)

        tabs = (root / "frontend/src/friends/components/ConnectionsTabs.tsx").read_text()
        self.assertNotIn("ml-1.5", tabs)
        self.assertIn("ms-1.5", tabs)

    def test_in_app_privacy_and_terms_links_and_dead_footer_removed(self):
        root = self._require_repo_root()
        app_tsx = (root / "frontend/src/App.tsx").read_text()
        footer_tsx = (root / "frontend/src/components/footer.tsx").read_text()
        sidebar_tsx = (root / "frontend/src/components/ui/Sidebar.tsx").read_text()
        self.assertIn("<Footer", app_tsx)
        for src in (footer_tsx, sidebar_tsx):
            self.assertIn('to="/privacy"', src)
            self.assertIn('to="/terms"', src)
        self.assertFalse((root / "frontend/src/components/layout/NexusFooter.tsx").exists())

    def test_auth_placeholders_and_ui_strings_translated(self):
        root = self._require_repo_root()
        auth_input = (root / "frontend/src/components/login/AuthInput.tsx").read_text()
        self.assertIn("placeholder && t(placeholder)", auth_input)

        i18n = (root / "frontend/src/i18n.tsx").read_text()
        for key in (
            "'Create a strong password'",
            "'Confirm your password'",
            "'Enter your password'",
            "'Draft saved'",
            "'Post published.'",
            "'Post deleted.'",
        ):
            self.assertGreaterEqual(i18n.count(key), 2, f"Missing fr/ar translation for {key}")

    def test_readme_accuracy_public_api_and_browser_limitations(self):
        root = self._require_repo_root()
        readme = (root / "README.md").read_text()
        self.assertNotIn("docker_compose.yml", readme)
        self.assertIn("docker-compose.yml", readme)
        self.assertIn("uvicorn main:socket_app", readme)
        self.assertNotIn("uvicorn main:app", readme)
        self.assertNotIn("PROJECT_ANALYSIS.md", readme)
        self.assertIn("llama-3.3-70b-instruct-fp8-fast", readme)
        self.assertNotIn("Llama 3.1 8B", readme)
        self.assertIn("17 tables", readme)
        self.assertIn("API_KEYS", readme)
        self.assertIn("message_reads", readme)
        self.assertIn("| Public API | 2 |", readme)
        self.assertIn("Firefox", readme)
        self.assertIn("Safari / WebKit", readme)


if __name__ == "__main__":
    unittest.main()
