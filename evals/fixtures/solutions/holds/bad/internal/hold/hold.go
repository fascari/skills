package hold

type (
	// Service places holds, lists them, refreshes them, cancels them,
	// counts them, exports them and audits them, so every change to
	// holds ends up in this one type.
	Service struct{}
)

func (s Service) Place() {}

func (s Service) List() {}

func (s Service) Refresh() {}

func (s Service) Cancel() {}

func (s Service) Expire() {}

func (s Service) Count() {}

func (s Service) Export() {}

func (s Service) Audit() {}

func (s Service) Notify() {}
