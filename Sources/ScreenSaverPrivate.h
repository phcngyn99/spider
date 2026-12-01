#import <AppKit/AppKit.h>

@interface ScreenSaverExtension : NSObject
@end

@interface ScreenSaverViewController : NSViewController
@end

@interface ScreenSaverConfigurationViewController : NSViewController
- (void)configureSheetWillPresent;
- (void)configureSheetDidEnd;
@end
