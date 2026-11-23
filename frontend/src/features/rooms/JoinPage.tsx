import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate, useNavigate, useParams } from "react-router";

import { describeApiError } from "../../api/client";
import { joinByInviteCode } from "../../api/rooms";
import { BackLink } from "../../components/BackLink";
import { Button, ButtonLink } from "../../components/Button";
import { CardPage } from "../../components/CardPage";
import { Notice } from "../../components/Notice";
import { useMe } from "../../hooks/useMe";
import { forgetPendingInvite, rememberPendingInvite } from "./pendingInvite";
import { MY_ROOMS_QUERY_KEY, roomQueryKey } from "./roomQueries";

/**
 * /join/:code, the invite link (FRONTEND.md section 8). Players join with one button. Visitors
 * log in or sign up first, and come back here afterwards (pendingInvite.ts).
 */
export function JoinPage() {
  const { code = "" } = useParams();
  const me = useMe();

  if (me.isPending) {
    return null;
  }
  if (!me.data) {
    return <InvitedVisitor inviteCode={code} />;
  }
  if (me.data.onboarding.needs_onboarding) {
    return <WelcomeStepFirst inviteCode={code} />;
  }
  return <JoinRoomCard inviteCode={code} />;
}

type Props = {
  inviteCode: string;
};

function InvitedVisitor({ inviteCode }: Props) {
  useEffect(() => {
    rememberPendingInvite(inviteCode);
  }, [inviteCode]);

  return (
    <CardPage backLink={<BackLink to="/">home</BackLink>} label="Invite" heading="You're invited!">
      <p className="text-ink-soft">
        Someone invited you to their room on Oinkcast. Log in or make a free account, and we'll bring you
        right back to this invite.
      </p>
      <div className="flex flex-col gap-3">
        <ButtonLink to="/login">Log in</ButtonLink>
        <ButtonLink to="/signup" variant="secondary">
          Make an account
        </ButtonLink>
      </div>
    </CardPage>
  );
}

/** The welcome step comes first. Its last step brings the player back here (landingPathFor). */
function WelcomeStepFirst({ inviteCode }: Props) {
  useEffect(() => {
    rememberPendingInvite(inviteCode);
  }, [inviteCode]);

  return <Navigate to="/welcome" replace />;
}

function JoinRoomCard({ inviteCode }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    // The player made it back to the invite, so it doesn't need remembering anymore.
    forgetPendingInvite();
  }, []);

  const join = useMutation({
    mutationFn: () => joinByInviteCode(inviteCode),
    onSuccess: async (room) => {
      queryClient.setQueryData(roomQueryKey(room.id), room);
      await navigate(`/rooms/${room.id}`, { replace: true });
      await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
    },
  });

  return (
    <CardPage backLink={<BackLink to="/">home</BackLink>} label="Invite" heading="Join a room">
      <p className="text-ink-soft">You were invited with this room code:</p>
      <p className="font-pixel text-2xl tracking-wide break-all text-ink">{inviteCode}</p>
      {join.error && <Notice tone="error">{describeApiError(join.error)}</Notice>}
      <Button className="w-full" disabled={join.isPending} onClick={() => join.mutate()}>
        {join.isPending ? "Joining..." : "Join room"}
      </Button>
    </CardPage>
  );
}
