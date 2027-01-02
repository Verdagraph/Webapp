<script lang="ts">
	import { WorkspaceEditor } from '@vdg-webapp/ui';

	import { workspaceId } from '$lib/seeds';
</script>

<WorkspaceEditor defaultId={workspaceId} includeWorkspacesMenu={false} />
