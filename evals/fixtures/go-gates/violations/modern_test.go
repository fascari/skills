package violations

import (
	"context"
	"testing"
)

func TestCtx_ShouldNotBeNil(t *testing.T) {
	ctx := context.Background()
	if ctx == nil {
		t.Fatal("nil context")
	}
}
