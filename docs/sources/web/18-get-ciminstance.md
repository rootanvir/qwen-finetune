# Get-CimInstance (CimCmdlets)

Source: https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance?view=powershell-7.6
Downloaded: 2026-12-24 (official Microsoft Learn page; HTML converted to text)

---

# Get-CimInstance

Module:

CimCmdlets Module

Gets the CIM instances of a class from a CIM server.

## Syntax

### ClassNameComputerSet (Default)

```
Get-CimInstance
    [-ClassName] <String>
    [-ComputerName <String[]>]
    [-KeyOnly]
    [-Namespace <String>]
    [-OperationTimeoutSec <UInt32>]
    [-QueryDialect <String>]
    [-Shallow]
    [-Filter <String>]
    [-Property <String[]>]
    [<CommonParameters>]
```

### ResourceUriSessionSet

```
Get-CimInstance
    -CimSession <CimSession[]>
    -ResourceUri <Uri>
    [-KeyOnly]
    [-Namespace <String>]
    [-OperationTimeoutSec <UInt32>]
    [-Shallow]
    [-Filter <String>]
    [-Property <String[]>]
    [<CommonParameters>]
```

### QuerySessionSet

```
Get-CimInstance
    -CimSession <CimSession[]>
    -Query <String>
    [-ResourceUri <Uri>]
    [-Namespace <String>]
    [-OperationTimeoutSec <UInt32>]
    [-QueryDialect <String>]
    [-Shallow]
    [<CommonParameters>]
```

### ClassNameSessionSet

```
Get-CimInstance
    [-ClassName] <String>
    -CimSession <CimSession[]>
    [-KeyOnly]
    [-Namespace <String>]
    [-OperationTimeoutSec <UInt32>]
    [-QueryDialect <String>]
    [-Shallow]
    [-Filter <String>]
    [-Property <String[]>]
    [<CommonParameters>]
```

### CimInstanceSessionSet

```
Get-CimInstance
    [-InputObject] <CimInstance>
    -CimSession <CimSession[]>
    [-ResourceUri <Uri>]
    [-OperationTimeoutSec <UInt32>]
    [<CommonParameters>]
```

### CimInstanceComputerSet

```
Get-CimInstance
    [-InputObject] <CimInstance>
    [-ResourceUri <Uri>]
    [-ComputerName <String[]>]
    [-OperationTimeoutSec <UInt32>]
    [<CommonParameters>]
```

### ResourceUriComputerSet

```
Get-CimInstance
    -ResourceUri <Uri>
    [-ComputerName <String[]>]
    [-KeyOnly]
    [-Namespace <String>]
    [-OperationTimeoutSec <UInt32>]
    [-Shallow]
    [-Filter <String>]
    [-Property <String[]>]
    [<CommonParameters>]
```

### QueryComputerSet

```
Get-CimInstance
    -Query <String>
    [-ResourceUri <Uri>]
    [-ComputerName <String[]>]
    [-Namespace <String>]
    [-OperationTimeoutSec <UInt32>]
    [-QueryDialect <String>]
    [-Shallow]
    [<CommonParameters>]
```

## Description

This cmdlet is only available on the Windows platform.

The Get-CimInstance cmdlet gets the CIM instances of a class from a CIM server. You can specify
either the class name or a query for this cmdlet. This cmdlet returns one or more CIM instance
objects representing a snapshot of the CIM instances present on the CIM server.

If the InputObject parameter is not specified, the cmdlet works in one of the following ways:

- If neither the ComputerName parameter nor the CimSession parameter is specified, then this
cmdlet works on local Windows Management Instrumentation (WMI) using a Component Object Model
(COM) session.

- If either the ComputerName parameter or the CimSession parameter is specified, then this
cmdlet works against the CIM server specified by either the ComputerName parameter or the
CimSession parameter.

If the InputObject parameter is specified, the cmdlet works in one of the following ways:

- If neither the ComputerName parameter nor the CimSession parameter is specified, then this
cmdlet uses the CIM session or computer name from the input object.

- If the either the ComputerName parameter or the CimSession parameter is specified, then
this cmdlet uses the either the CimSession parameter value or ComputerName parameter value.

## Examples

### Example 1: Get the CIM instances of a specified class

This example retrieves the CIM instances of a class named Win32_Process.

```
Get-CimInstance -ClassName Win32_Process
```

### Example 2: Get a list of namespaces from a WMI server

This example retrieves a list of namespaces under the root namespace on a WMI server.

```
Get-CimInstance -Namespace root -ClassName __Namespace
```

### Example 3: Get instances of a class filtered by using a query

This example retrieves all the CIM instances that start with the letter P of a class named
Win32_Process using the query specified by a Query parameter.

```
Get-CimInstance -Query "SELECT * from Win32_Process WHERE name LIKE 'P%'"
```

### Example 4: Get instances of a class filtered by using a class name and a filter expression

This example retrieves all the CIM instances that start with the letter P of a class named
Win32_Process using the Filter parameter.

```
Get-CimInstance -ClassName Win32_Process -Filter "Name like 'P%'"
```

### Example 5: Get the CIM instances with only key properties filled in

This example creates a new CIM instance in memory for a class named Win32_Process with
the key property @{ "Handle"=0 } and stores it in a variable named $x. The variable is passed as
a CIM instance to the Get-CimInstance cmdlet to get a particular instance.

```
$instance = @{
    ClassName = 'Win32_Process'
    Namespace = 'root/CIMV2'
    Properties = @{
        Handle = 0
    }
    Key = 'Handle'
    ClientOnly = $true
}
$x = New-CimInstance @instance
Get-CimInstance -CimInstance $x
```

### Example 6: Retrieve CIM instances and reuse them

This example gets the CIM instances of a class named Win32_Process and stores them in
the variables $x and $y. The variable $x is then formatted in a table containing only the
Name and KernelModeTime properties, the table set to AutoSize.

```
$x, $y = Get-CimInstance -ClassName Win32_Process
$x | Format-Table -Property Name, KernelModeTime -AutoSize
```

```
Name                 KernelModeTime
----                 --------------
System Idle Process 157238797968750
```

### Example 7: Get CIM instances from remote computer

This example retrieves the CIM instances of a class named Win32_ComputerSystem from the remote
computers named Server01 and Server02.

```
Get-CimInstance -ClassName Win32_ComputerSystem -ComputerName Server01, Server02
```

### Example 8: Getting only the key properties, instead of all properties

This example retrieves only the key properties, which reduces the size of the object and network
traffic.

```
$x = Get-CimInstance -Class Win32_Process -KeyOnly
$x | Invoke-CimMethod -MethodName GetOwner
```

### Example 9: Getting only a subset of properties, instead of all properties

This example retrieves only a subset of properties, which reduces the size of the object and network
traffic.

```
Get-CimInstance -Class Win32_Process -Property Name, KernelModeTime
$x = Get-CimInstance -Class Win32_Process -Property Name, KernelModeTime
$x | Invoke-CimMethod -MethodName GetOwner
```

The instance retrieved with the Property parameter can be used to perform other CIM operations,
for example Set-CimInstance or Invoke-CimMethod.

### Example 10: Get the CIM instance using CIM session

This example creates a CIM session on the computers named Server01 and Server02 using the
New-CimSession cmdlet and stores the session information in a variable named $s. The contents of
the variable are then passed to Get-CimInstance by using the CimSession parameter, to get the
CIM instances of the class named Win32_ComputerSystem.

```
$s = New-CimSession -ComputerName Server01, Server02
Get-CimInstance -ClassName Win32_ComputerSystem -CimSession $s
```

## Parameters

### -CimSession

Specifies the CIM session to use for this cmdlet. Enter a variable that contains the CIM session or
a command that creates or gets the CIM session, such as the New-CimSession or Get-CimSession
cmdlets. For more information, see
about_CimSession.

#### Parameter properties

Type: |
CimSession[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ResourceUriSessionSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

QuerySessionSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

CimInstanceSessionSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -ClassName

Specifies the name of the CIM class for which to retrieve the CIM instances. You can use tab
completion to browse the list of classes, because PowerShell gets a list of classes from the local
WMI server to provide a list of class names.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ClassNameComputerSet

Position: | 0 |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | 0 |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -ComputerName

Specifies computer on which you want to run the CIM operation. You can specify a fully qualified
domain name (FQDN), a NetBIOS name, or an IP address. If you do not specify this parameter, the
cmdlet performs the operation on the local computer using Component Object Model (COM).

If you specify this parameter, the cmdlet creates a temporary session to the specified computer
using the WsMan protocol.

If multiple operations are being performed on the same computer, connect using a CIM session for
better performance.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | CN, ServerName |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

CimInstanceComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QueryComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -Filter

Specifies a where clause to use as a filter. Specify the clause in either the WQL or the CQL
query language. Do not include the WHERE keyword in the value of the parameter.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -InputObject

Specifies a CIM instance object to use as input.

If you are already working with a CIM instance object, you can use this parameter to pass the CIM
instance object in order to get the latest snapshot from the CIM server. When you pass a CIM
instance object as an input, Get-CimInstance returns the object from server using a get CIM
operation, instead of an enumerate or query operation. Using a get CIM operation is more efficient
than retrieving all instances and then filtering them.

The InputObject parameter doesn't enumerate over collections. If a collection is passed, an
error is thrown. When working with collections, pipe the input to enumerate the values.

If the CIM class does not implement the get operation, then specifying the InputObject parameter
returns an error.

#### Parameter properties

Type: | CimInstance
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | CimInstance |

#### Parameter sets

CimInstanceSessionSet

Position: | 0 |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

CimInstanceComputerSet

Position: | 0 |

Mandatory: | True |

Value from pipeline: | True |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -KeyOnly

Indicates that only objects with key properties populated are returned. Specifying the KeyOnly
parameter reduces the amount of data transferred over the network.

Use the KeyOnly parameter to return only a small portion of the object, which can be used for
other operations, such as the Set-CimInstance or Get-CimAssociatedInstance cmdlets.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ResourceUriSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Namespace

Specifies the namespace of CIM class.

The default namespace is root/CIMV2. You can use tab completion to browse the list of
namespaces, because PowerShell gets a list of namespaces from the local WMI server to provide the
list of namespaces.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QuerySessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QueryComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -OperationTimeoutSec

Specifies the amount of time that the cmdlet waits for a response from the computer. By default, the
value of this parameter is 0, which means that the cmdlet uses the default timeout value for the
server.

If the OperationTimeoutSec parameter is set to a value less than the robust connection retry
timeout of 3 minutes, network failures that last more than the value of the OperationTimeoutSec
parameter are not recoverable, because the operation on the server times out before the client can
reconnect.

#### Parameter properties

Type: | UInt32
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | OT |

#### Parameter sets

(All)

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### -Property

Specifies a set of instance properties to retrieve. Use this parameter when you need to reduce the
size of the object returned, either in memory or over the network. The object returned also contains
the key properties even if you have not listed them using the Property parameter. Other
properties of the class are present but they are not populated.

#### Parameter properties

Type: |
String[]

|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

Aliases: | SelectProperties |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -Query

Specifies a query to run on the CIM server. If the value specified contains double quotes ",
single quotes ', or a backslash \, you must escape those characters by prefixing them with the
backslash character. If the value specified uses the WQL LIKE operator, then you must escape
the following characters by enclosing them in square brackets []: percent %, underscore _,
or opening square bracket [.

You cannot use a metadata query to retrieve a list of classes or an event query. To retrieve a list
of classes, use the Get-CimClass cmdlet. To retrieve an event query, use the
Register-CimIndicationEvent cmdlet.

You can specify the query dialect using the QueryDialect parameter.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

QuerySessionSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QueryComputerSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -QueryDialect

Specifies the query language used for the Query parameter. The acceptable values for this parameter
are: WQL or CQL. The default value is WQL.

#### Parameter properties

Type: | String
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QuerySessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QueryComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -ResourceUri

Specifies the resource uniform resource identifier (URI) of the resource class or instance. The URI
is used to identify a specific type of resource, such as disks or processes, on a computer.

A URI consists of a prefix and a path to a resource. For example:

- http://schemas.microsoft.com/wbem/wsman/1/wmi/root/cimv2/Win32_LogicalDisk

- http://intel.com/wbem/wscim/1/amt-schema/1/AMT_GeneralSettings

By default, if you do not specify this parameter, the DMTF standard resource URI
http://schemas.dmtf.org/wbem/wscim/1/cim-schema/2/ is used and the class name is appended to it.

ResourceUri can only be used with CIM sessions created using the WSMan protocol, or when
specifying the ComputerName parameter, which creates a CIM session using WSMan. If you specify
this parameter without specifying the ComputerName parameter, or if you specify a CIM session
created using DCOM protocol, you will get an error, because the DCOM protocol does not support the
ResourceUri parameter.

If both the ResourceUri parameter and the Filter parameter are specified, the Filter
parameter is ignored.

#### Parameter properties

Type: | Uri
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ResourceUriSessionSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | True |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QuerySessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

QueryComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

CimInstanceSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

CimInstanceComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | True |

Value from remaining arguments: | False |

### -Shallow

Indicates that the instances of a class are returned without including the instances of any child
classes. By default, the cmdlet returns the instances of a class and its child classes.

#### Parameter properties

Type: | SwitchParameter
|

Default value: | None |

Supports wildcards: | False |

DontShow: | False |

#### Parameter sets

ClassNameComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ResourceUriSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

QuerySessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ClassNameSessionSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

ResourceUriComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

QueryComputerSet

Position: | Named |

Mandatory: | False |

Value from pipeline: | False |

Value from pipeline by property name: | False |

Value from remaining arguments: | False |

### CommonParameters

This cmdlet supports the common parameters: -Debug, -ErrorAction, -ErrorVariable,
-InformationAction, -InformationVariable, -OutBuffer, -OutVariable, -PipelineVariable,
-ProgressAction, -Verbose, -WarningAction, and -WarningVariable. For more information, see
about_CommonParameters.

## Inputs

### CimInstance

You can pipe a CIM instance object to this cmdlet.

## Outputs

### CimInstance

This cmdlet returns one or more CIM instance objects representing a snapshot of the CIM instances on
the CIM server.

## Notes

PowerShell includes the following aliases for Get-CimInstance:

- Windows:

- gcim

This cmdlet is only available on Windows platforms.

## Related Links

- Format-Table

- Get-CimAssociatedInstance

- Get-CimClass

- Invoke-CimMethod

- New-CimInstance

- Register-CimIndicationEvent

- Remove-CimInstance

- Set-CimInstance

- about_WQL

Collaborate with us on GitHub

The source for this content can be found on GitHub, where you can also create and review issues and pull requests. For more information, see our contributor guide.

PowerShell

Open a documentation issue

Provide product feedback

## Feedback

Was this page helpful?

No

Need help with this topic?

Want to try using Ask Learn to clarify or guide you through this topic?
