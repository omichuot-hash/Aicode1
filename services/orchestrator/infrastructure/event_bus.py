from typing import Dict, List, Callable, Any, Optional
from services.orchestrator.infrastructure.logging_engine import studio_logger

class EventBus:
    """
    Decoupled Event Publisher/Subscriber Broker.
    """
    def __init__(self):
        self._listeners: Dict[str, List[Callable[[Any], None]]] = {}

    def subscribe(self, event_type: str, callback: Callable[[Any], None]) -> None:
        if event_type not in self._listeners:
            self._listeners[event_type] = []
        self._listeners[event_type].append(callback)

    def publish(self, event_type: str, data: Any) -> None:
        listeners = self._listeners.get(event_type, [])
        
        studio_logger.info(
            "Event published",
            extra={"extra_attrs": {"event_type": event_type, "listeners_count": len(listeners)}}
        )
        
        for listener in listeners:
            try:
                listener(data)
            except Exception as e:
                studio_logger.error(
                    "Error invoking event subscriber",
                    extra={"extra_attrs": {"event_type": event_type, "error": str(e)}}
                )

class NotificationService:
    """
    Sends workspace visual/email alerts when job conditions change.
    """
    def __init__(self, bus: EventBus = None):
        self.bus = bus or global_event_bus
        self.notifications_log: List[Dict[str, Any]] = []
        
        # Self register to notifications triggers
        self.bus.subscribe("job_completed", self.handle_job_completed)
        self.bus.subscribe("collaborator_invited", self.handle_user_invited)

    def handle_job_completed(self, data: Dict[str, Any]) -> None:
        self._create_notification(
            user_id=data.get("user_id"),
            title="Job Render Completed",
            message=f"Your rendering task {data.get('job_id')} succeeded! Output path: {data.get('output_url')}"
        )

    def handle_user_invited(self, data: Dict[str, Any]) -> None:
        self._create_notification(
            user_id=data.get("user_id"),
            title="Workspace Invitation",
            message=f"You have been invited to join the workspace {data.get('workspace_name')} as {data.get('role')}."
        )

    def _create_notification(self, user_id: Optional[str], title: str, message: str) -> None:
        alert = {
            "user_id": user_id,
            "title": title,
            "message": message,
            "read": False
        }
        self.notifications_log.append(alert)
        studio_logger.info(
            "Notification successfully enqueued",
            extra={"extra_attrs": {"title": title, "user_id": user_id}}
        )

# Global singleton messaging references
global_event_bus = EventBus()
notification_service = NotificationService(global_event_bus)
